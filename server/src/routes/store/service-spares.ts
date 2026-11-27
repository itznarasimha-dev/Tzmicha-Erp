import { Router } from 'express'
import { z } from 'zod'
import { withRls, one, many, audit, nextDocNumber } from '../../db/transaction.js'
import { AppError } from '../../errors.js'
import { sendData, validateBody, validatedBody } from '../../http.js'
import { optionalText, uuidSchema } from '../../lib/validation.js'

export const storeServiceSparesRouter = Router()

// -----------------------------------------------------------------------------
// 1. List Service Spare Parts Requests
// -----------------------------------------------------------------------------
storeServiceSparesRouter.get('/', async (req, res) => {
  const auth = req.auth!

  const requests = await withRls(auth, async (client) => {
    let sql = `
      select 
        r.*,
        w.name as warehouse_name,
        u.name as requested_by_name,
        coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'id', l.id,
                'productId', l.product_id,
                'productName', p.name,
                'productSku', p.code,
                'quantityRequested', l.quantity_requested,
                'quantityIssued', l.quantity_issued,
                'binLocation', l.bin_location,
                'batchNumber', l.batch_number
              )
            )
            from erp.service_spare_parts_lines l
            join erp.products p on p.id = l.product_id
            where l.request_id = r.id
          ),
          '[]'::jsonb
        ) as lines
      from erp.service_spare_parts_requests r
      left join erp.warehouses w on w.id = r.warehouse_id
      left join erp.users u on u.id = r.requested_by
      where r.org_id = $1
    `
    const params: any[] = [auth.orgId]

    if (!auth.isAdmin && auth.warehouseId) {
      params.push(auth.warehouseId)
      sql += ` and r.warehouse_id = $${params.length}`
    }

    sql += ` order by r.created_at desc limit 100`
    return many(client, sql, params)
  }, { readOnly: true })

  sendData(res, requests)
})

// -----------------------------------------------------------------------------
// 2. Issue Spare Parts to Field Service Technician
// -----------------------------------------------------------------------------
const issueSparePartsSchema = z.object({
  lines: z.array(
    z.object({
      lineId: uuidSchema.optional(),
      productId: uuidSchema,
      quantity: z.number().positive('Quantity must be greater than 0'),
      binLocation: optionalText(),
      batchNumber: optionalText(),
    })
  ).min(1, 'At least one line item is required to issue spare parts'),
  notes: optionalText(),
})

storeServiceSparesRouter.post('/:id/issue', validateBody(issueSparePartsSchema), async (req, res) => {
  const auth = req.auth!
  const requestId = uuidSchema.parse(req.params.id)
  const body = validatedBody<z.infer<typeof issueSparePartsSchema>>(req)

  const result = await withRls(auth, async (client) => {
    const request = await one<any>(
      client,
      `select * from erp.service_spare_parts_requests where id = $1 and org_id = $2 for update`,
      [requestId, auth.orgId]
    )
    if (!request) throw AppError.notFound('Spare parts request not found')

    if (request.status === 'issued') {
      throw AppError.badRequest('This spare parts request has already been fully issued')
    }

    let totalQuantity = 0

    // Deduct stock for each spare part issued
    for (const line of body.lines) {
      totalQuantity += line.quantity

      await client.query(
        `insert into erp.stock_movements (
          org_id, product_id, warehouse_id, movement_type, quantity, reference_type, reference_id, created_by
        ) values ($1, $2, $3, 'outward', $4, 'service_issue', $5, $6)`,
        [auth.orgId, line.productId, request.warehouse_id, line.quantity, requestId, auth.userId]
      )

      if (line.lineId) {
        await client.query(
          `update erp.service_spare_parts_lines
           set quantity_issued = quantity_issued + $1,
               bin_location = coalesce($2, bin_location),
               batch_number = coalesce($3, batch_number)
           where id = $4 and org_id = $5`,
          [line.quantity, line.binLocation || null, line.batchNumber || null, line.lineId, auth.orgId]
        )
      }
    }

    const updated = await one<any>(
      client,
      `update erp.service_spare_parts_requests
       set status = 'issued',
           issued_by = $1,
           issued_at = now()
       where id = $2 and org_id = $3
       returning *`,
      [auth.userId, requestId, auth.orgId]
    )

    await audit(
      client,
      'service_spares.issue',
      'service_spare_parts_request',
      requestId,
      `Spare parts issued for ticket ${request.service_ticket_id || request.request_number} (${totalQuantity} units)`,
      null,
      { requestNumber: request.request_number, totalQuantity }
    )

    return updated
  })

  sendData(res, result)
})
