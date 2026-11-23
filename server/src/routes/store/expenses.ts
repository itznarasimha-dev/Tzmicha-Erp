import { Router } from 'express';
import { z } from 'zod';
import { withRls, one, many, count, audit } from '../../db/transaction.js';
import { AppError } from '../../errors.js';
import { sendData, validateBody, validatedBody } from '../../http.js';
import { uuidSchema } from '../../lib/validation.js';

export const storeExpensesRouter = Router();

// Allowed store-specific expense categories
const STORE_EXPENSE_CATEGORIES = [
  'transportation',
  'loading_unloading',
  'packaging',
  'local_delivery',
  'vehicle_maintenance',
  'store_consumables',
  'handling_charges',
  'return_transportation',
  'damage_related',
  'other_approved_store'
];

// GET /api/store/expenses - List Store Keeper's own regional store expenses
storeExpensesRouter.get('/', async (req, res) => {
  const auth = req.auth!;
  const categoryParam = req.query.category ? String(req.query.category) : null;

  // Enforce 403 if sales or marketing expenses requested
  if (categoryParam && (categoryParam.startsWith('sales') || categoryParam.startsWith('marketing') || categoryParam === 'wallet' || categoryParam === 'field_visit')) {
    throw AppError.forbidden('Access denied: Store Keepers cannot query sales or marketing expense ledgers');
  }

  const expenses = await withRls(auth, async (client) => {
    let sql = `
      select 
        e.id,
        e.claim_number,
        e.category,
        e.amount,
        e.description,
        e.remarks,
        e.receipt_url,
        e.status,
        e.region_id,
        reg.name as region_name,
        e.created_at,
        e.approved_at,
        e.approved_by,
        u_app.name as approved_by_name,
        e.paid_at,
        e.payment_reference,
        e.payment_mode
      from erp.expense_claims e
      left join erp.regions reg on reg.id = e.region_id
      left join erp.users u_app on u_app.id = e.approved_by
      where e.org_id = $1
        and e.category = any($2)
        and (e.user_id = $3 or $4 = true)
    `;
    const params: any[] = [
      auth.orgId,
      STORE_EXPENSE_CATEGORIES,
      auth.userId,
      auth.isAdmin
    ];

    if (!auth.isAdmin && auth.regionId) {
      params.push(auth.regionId);
      sql += ` and (e.region_id = $${params.length} or e.region_id is null)`;
    }

    sql += ` order by e.created_at desc limit 100`;

    return many(client, sql, params);
  }, { readOnly: true });

  sendData(res, expenses);
});

// GET /api/store/expenses/paid-history - Store Keeper's Own Paid History
storeExpensesRouter.get('/paid-history', async (req, res) => {
  const auth = req.auth!;

  const paidHistory = await withRls(auth, async (client) => {
    const sql = `
      select 
        e.id,
        e.claim_number,
        e.category,
        e.amount as approved_amount,
        coalesce(e.paid_amount, e.amount) as paid_amount,
        e.description,
        e.paid_at,
        e.payment_mode,
        e.payment_reference,
        e.voucher_url,
        e.receipt_url,
        e.status,
        e.created_at
      from erp.expense_claims e
      where e.org_id = $1
        and e.user_id = $2
        and e.category = any($3)
        and e.status = 'paid'
      order by e.paid_at desc nulls last, e.created_at desc limit 100
    `;
    return many(client, sql, [auth.orgId, auth.userId, STORE_EXPENSE_CATEGORIES]);
  }, { readOnly: true });

  sendData(res, paidHistory);
});

// POST /api/store/expenses - Submit New Store Expense
const createStoreExpenseSchema = z.object({
  category: z.enum(STORE_EXPENSE_CATEGORIES as [string, ...string[]]),
  amount: z.number().positive('Expense amount must be greater than zero'),
  description: z.string().trim().min(3, 'Expense description is required'),
  receiptUrl: z.string().optional(),
  linkType: z.enum(['purchase', 'dispatch', 'return', 'stock_movement', 'none']).optional(),
  linkId: z.string().optional(),
});

storeExpensesRouter.post('/', validateBody(createStoreExpenseSchema), async (req, res) => {
  const auth = req.auth!;
  const data = validatedBody<z.infer<typeof createStoreExpenseSchema>>(req);

  const created = await withRls(auth, async (client) => {
    const claimNumber = `EXP-STR-${Date.now().toString().slice(-6)}`;

    const row = await one<any>(
      client,
      `insert into erp.expense_claims (
        org_id, user_id, claim_number, category, amount, description,
        receipt_url, status, region_id, created_at, updated_at
      ) values ($1, $2, $3, $4, $5, $6, $7, 'pending', $8, now(), now())
      returning *`,
      [
        auth.orgId,
        auth.userId,
        claimNumber,
        data.category,
        data.amount,
        data.description,
        data.receiptUrl || null,
        auth.regionId || null
      ]
    );

    await audit(
      client,
      'store_expense.submit',
      'expense_claim',
      row.id,
      `Store Keeper ${auth.name} submitted ${data.category} expense of ₹${data.amount}`,
      null,
      { amount: data.amount, category: data.category }
    );

    return row;
  });

  sendData(res, created, 201);
});
