import { Router } from 'express';
import { z } from 'zod';
import { withRls, one, many, audit } from '../../db/transaction.js';
import { AppError } from '../../errors.js';
import { sendData, validateBody, validatedBody } from '../../http.js';
import { uuidSchema } from '../../lib/validation.js';

export const storeReturnsRouter = Router();

// GET /api/store/returns - Returns queue awaiting Store Keeper physical dock receiving & inspection
storeReturnsRouter.get('/', async (req, res) => {
  const auth = req.auth!;

  const returns = await withRls(auth, async (client) => {
    let sql = `
      select 
        r.id,
        r.return_number,
        r.source_type, -- 'customer_sales' or 'service_request'
        r.service_request_id,
        r.service_engineer_id,
        r.service_engineer_name,
        r.customer_id,
        c.name as customer_name,
        r.original_invoice_id,
        r.original_dispatch_id,
        r.product_id,
        p.name as product_name,
        p.code as product_sku,
        coalesce(p.uom, 'Nos') as product_unit,
        r.batch_id,
        b.batch_number,
        r.return_quantity,
        r.reason,
        r.condition_reported,
        r.admin_approval_id,
        r.admin_instruction,
        r.status, -- 'approved_awaiting_store', 'store_inspected', 'restocked', 'scrapped'
        r.region_id,
        r.inspected_quantity,
        r.disposition,
        r.inspection_notes,
        r.inspection_photos,
        r.store_received_at,
        r.store_received_by_user_id,
        r.created_at
      from erp.customer_returns r
      join erp.products p on p.id = r.product_id
      left join erp.customers c on c.id = r.customer_id
      left join erp.product_batches b on b.id = r.batch_id
      where r.org_id = $1
        and r.status in ('approved_awaiting_store', 'store_inspected', 'restocked', 'scrapped')
    `;
    const params: any[] = [auth.orgId];

    if (!auth.isAdmin && auth.regionId) {
      params.push(auth.regionId);
      sql += ` and (r.region_id = $${params.length} or r.region_id is null)`;
    }

    sql += ` order by case when r.status = 'approved_awaiting_store' then 0 else 1 end, r.created_at desc limit 100`;

    return many(client, sql, params);
  }, { readOnly: true });

  sendData(res, returns);
});

// POST /api/store/returns/:id/receive-and-inspect - Store Keeper inspects and records disposition
const inspectReturnSchema = z.object({
  inspectedQuantity: z.number().positive(),
  condition: z.enum(['good_condition', 'damaged_repairable', 'scrap_destroyed']),
  disposition: z.enum(['restock_to_inventory', 'hold_for_service', 'mark_as_scrap', 'return_to_supplier']),
  inspectionNotes: z.string().trim().min(3, 'Inspection notes are mandatory'),
  photos: z.array(z.string()).default([]),
});

storeReturnsRouter.post('/:id/receive-and-inspect', validateBody(inspectReturnSchema), async (req, res) => {
  const auth = req.auth!;
  const id = uuidSchema.parse(req.params.id);
  const data = validatedBody<z.infer<typeof inspectReturnSchema>>(req);

  const updated = await withRls(auth, async (client) => {
    // Row lock on customer return record
    const ret = await one<any>(
      client,
      `select * from erp.customer_returns where id = $1 and org_id = $2 for update`,
      [id, auth.orgId]
    );

    if (!ret) throw AppError.notFound('Return record not found');

    if (!auth.isAdmin && auth.regionId && ret.region_id && ret.region_id !== auth.regionId) {
      throw AppError.forbidden('You are only authorized to inspect returns for your assigned region');
    }

    const newStatus = data.disposition === 'restock_to_inventory' ? 'restocked' : data.disposition === 'mark_as_scrap' ? 'scrapped' : 'store_inspected';

    // Update return record with store inspection timestamp (GATES FINANCE REFUND RELEASE)
    const result = await one<any>(
      client,
      `update erp.customer_returns
       set status = $1,
           inspected_quantity = $2,
           condition_received = $3,
           disposition = $4,
           inspection_notes = $5,
           inspection_photos = $6,
           store_received_at = now(),
           store_received_by_user_id = $7,
           updated_at = now()
       where id = $8 and org_id = $9
       returning *`,
      [
        newStatus,
        data.inspectedQuantity,
        data.condition,
        data.disposition,
        data.inspectionNotes,
        JSON.stringify(data.photos),
        auth.userId,
        id,
        auth.orgId
      ]
    );

    // If disposition is restock, increase regional sellable inventory
    if (data.disposition === 'restock_to_inventory') {
      await client.query(
        `insert into erp.stock_movements (
          org_id, movement_type, product_id, batch_id, region_id, quantity,
          reference_type, reference_id, performed_by, notes
        ) values ($1, 'customer_return_restock', $2, $3, $4, $5, 'customer_return', $6, $7, $8)`,
        [
          auth.orgId,
          ret.product_id,
          ret.batch_id,
          ret.region_id,
          data.inspectedQuantity,
          ret.return_number,
          auth.userId,
          `Restocked ${data.inspectedQuantity} units from Return ${ret.return_number}: ${data.inspectionNotes}`
        ]
      );
    } else if (data.disposition === 'mark_as_scrap') {
      await client.query(
        `insert into erp.stock_movements (
          org_id, movement_type, product_id, batch_id, region_id, quantity,
          reference_type, reference_id, performed_by, notes
        ) values ($1, 'scrap_write_off', $2, $3, $4, $5, 'customer_return', $6, $7, $8)`,
        [
          auth.orgId,
          ret.product_id,
          ret.batch_id,
          ret.region_id,
          data.inspectedQuantity,
          ret.return_number,
          auth.userId,
          `Written off as scrap from Return ${ret.return_number}: ${data.inspectionNotes}`
        ]
      );
    }

    await audit(
      client,
      'return.inspect',
      'customer_return',
      id,
      `Store Keeper ${auth.name} completed dock inspection for Return ${ret.return_number}: disposition = ${data.disposition}`,
      null,
      { disposition: data.disposition, quantity: data.inspectedQuantity }
    );

    return result;
  });

  sendData(res, updated);
});
