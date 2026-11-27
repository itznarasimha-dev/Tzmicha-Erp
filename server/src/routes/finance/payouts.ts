import { Router } from 'express'
import { z } from 'zod'
import { withRls, one, many, audit, nextDocNumber } from '../../db/transaction.js'
import { AppError } from '../../errors.js'
import { sendData, validateBody, validatedBody } from '../../http.js'
import { authenticate } from '../../middleware/auth.js'
import { optionalText, uuidSchema } from '../../lib/validation.js'

export const payoutsRouter = Router()

payoutsRouter.use(authenticate)

// -----------------------------------------------------------------------------
// 1. GET /api/finance/payouts - List Payout Queue Items
// -----------------------------------------------------------------------------
payoutsRouter.get('/', async (req, res) => {
  const auth = req.auth!
  const status = req.query.status ? String(req.query.status) : null

  const payouts = await withRls(auth, async (client) => {
    let sql = `
      select p.*, b.account_name as bank_name, u.name as approved_by_name
      from erp.finance_payout_queue p
      left join erp.bank_accounts b on b.id = p.bank_account_id
      left join erp.users u on u.id = p.approved_by
      where p.org_id = $1
    `
    const params: any[] = [auth.orgId]
    if (status && status !== 'all') {
      params.push(status)
      sql += ` and p.status = $${params.length}`
    }
    sql += ` order by p.created_at desc limit 100`
    return many(client, sql, params)
  }, { readOnly: true })

  sendData(res, payouts)
})

// -----------------------------------------------------------------------------
// 2. POST /api/finance/payouts/enqueue - Enqueue Approved Payout
// -----------------------------------------------------------------------------
const enqueuePayoutSchema = z.object({
  sourceType: z.enum(['mkt_expense', 'hr_payroll', 'hr_expense', 'customer_refund', 'supplier_bill', 'store_charge']),
  sourceId: uuidSchema,
  sourceRef: z.string().trim().min(1, 'Source reference identifier is required'),
  beneficiaryName: z.string().trim().min(2, 'Beneficiary name is required'),
  beneficiaryAccount: optionalText(),
  beneficiaryIfsc: optionalText(),
  amount: z.number().positive('Disbursement amount must be positive'),
})

payoutsRouter.post('/enqueue', validateBody(enqueuePayoutSchema), async (req, res) => {
  const auth = req.auth!
  const body = validatedBody<z.infer<typeof enqueuePayoutSchema>>(req)

  const created = await withRls(auth, async (client) => {
    const payoutNumber = await nextDocNumber(client, auth.orgId, 'payout')

    const item = await one<any>(
      client,
      `insert into erp.finance_payout_queue (
        org_id, payout_number, source_type, source_id, source_ref,
        beneficiary_name, beneficiary_account, beneficiary_ifsc, amount,
        status, approved_by
      ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending_disbursement', $10)
      on conflict (org_id, source_type, source_id) do update set
        amount = excluded.amount,
        beneficiary_name = excluded.beneficiary_name,
        updated_at = now()
      returning *`,
      [
        auth.orgId,
        payoutNumber,
        body.sourceType,
        body.sourceId,
        body.sourceRef,
        body.beneficiaryName,
        body.beneficiaryAccount || null,
        body.beneficiaryIfsc || null,
        body.amount,
        auth.userId,
      ]
    )

    await audit(
      client,
      'payout.enqueue',
      'finance_payout_queue',
      item.id,
      `Enqueued payout ${payoutNumber} for ₹${body.amount} (${body.beneficiaryName})`,
      null,
      { payoutNumber, sourceType: body.sourceType, amount: body.amount }
    )

    return item
  })

  sendData(res, created, 201)
})

// -----------------------------------------------------------------------------
// 3. POST /api/finance/payouts/:id/disburse - Execute Disbursement
// -----------------------------------------------------------------------------
const disburseSchema = z.object({
  paymentReference: z.string().trim().min(3, 'Transaction reference/UTR number is required'),
  bankAccountId: uuidSchema.optional(),
})

payoutsRouter.post('/:id/disburse', validateBody(disburseSchema), async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)
  const body = validatedBody<z.infer<typeof disburseSchema>>(req)

  const updated = await withRls(auth, async (client) => {
    const item = await one<any>(
      client,
      `select id, payout_number, status, amount from erp.finance_payout_queue where id = $1 and org_id = $2 for update`,
      [id, auth.orgId]
    )
    if (!item) throw AppError.notFound('Payout queue record not found')

    if (item.status === 'disbursed') {
      throw AppError.badRequest('This payout has already been disbursed')
    }

    const disbursed = await one<any>(
      client,
      `update erp.finance_payout_queue
       set status = 'disbursed',
           payment_reference = $1,
           bank_account_id = coalesce($2, bank_account_id),
           disbursed_at = now(),
           updated_at = now()
       where id = $3 and org_id = $4
       returning *`,
      [body.paymentReference, body.bankAccountId || null, id, auth.orgId]
    )

    await audit(
      client,
      'payout.disburse',
      'finance_payout_queue',
      id,
      `Payout ${item.payout_number} disbursed via UTR ${body.paymentReference}`,
      null,
      { payoutNumber: item.payout_number, utr: body.paymentReference, amount: item.amount }
    )

    return disbursed
  })

  sendData(res, updated)
})
