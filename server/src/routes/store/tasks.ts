import { Router } from 'express';
import { z } from 'zod';
import { withRls, one, many, audit } from '../../db/transaction.js';
import { AppError } from '../../errors.js';
import { sendData, validateBody, validatedBody } from '../../http.js';
import { uuidSchema } from '../../lib/validation.js';

export const storeTasksRouter = Router();

// GET /api/store/tasks - List Store Keeper Tasks for their Region
storeTasksRouter.get('/', async (req, res) => {
  const auth = req.auth!;
  const statusFilter = req.query.status ? String(req.query.status) : null;

  const tasks = await withRls(auth, async (client) => {
    let sql = `
      select 
        t.id,
        t.task_number,
        t.case_id,
        t.region_id,
        reg.name as region_name,
        t.task_type,
        t.title,
        t.description,
        t.product_id,
        p.name as product_name,
        p.code as product_sku,
        coalesce(p.uom, 'Nos') as product_unit,
        t.batch_id,
        b.batch_number,
        t.quantity,
        t.status,
        t.admin_instruction,
        t.admin_decided_by_user_id,
        u_adm.name as admin_decided_by_name,
        t.assigned_to_user_id,
        t.completion_remarks,
        t.completion_photo_url,
        t.gate_pass_number,
        t.completed_at,
        t.created_at
      from erp.store_keeper_tasks t
      join erp.regions reg on reg.id = t.region_id
      join erp.products p on p.id = t.product_id
      left join erp.product_batches b on b.id = t.batch_id
      left join erp.users u_adm on u_adm.id = t.admin_decided_by_user_id
      where t.org_id = $1
    `;
    const params: any[] = [auth.orgId];

    // Regional isolation
    if (!auth.isAdmin && auth.regionId) {
      params.push(auth.regionId);
      sql += ` and (t.region_id = $${params.length} or t.region_id is null)`;
    }

    if (statusFilter && statusFilter !== 'all') {
      params.push(statusFilter);
      sql += ` and t.status = $${params.length}`;
    }

    sql += ` order by case when t.status = 'pending' then 0 when t.status = 'in_progress' then 1 else 2 end, t.created_at desc limit 100`;

    return many(client, sql, params);
  }, { readOnly: true });

  sendData(res, tasks);
});

// POST /api/store/tasks/:id/complete - Complete Store Keeper Task
const completeTaskSchema = z.object({
  remarks: z.string().trim().min(3, 'Completion remarks are required'),
  photoUrl: z.string().optional(),
  gatePassNumber: z.string().optional(),
});

storeTasksRouter.post('/:id/complete', validateBody(completeTaskSchema), async (req, res) => {
  const auth = req.auth!;
  const id = uuidSchema.parse(req.params.id);
  const { remarks, photoUrl, gatePassNumber } = validatedBody<z.infer<typeof completeTaskSchema>>(req);

  const updated = await withRls(auth, async (client) => {
    // Row lock on task
    const task = await one<any>(
      client,
      `select * from erp.store_keeper_tasks where id = $1 and org_id = $2 for update`,
      [id, auth.orgId]
    );

    if (!task) throw AppError.notFound('Store Keeper task not found');

    if (!auth.isAdmin && auth.regionId && task.region_id !== auth.regionId) {
      throw AppError.forbidden('You are only authorized to complete tasks for your assigned region');
    }

    if (task.status === 'completed') {
      throw AppError.badRequest('This task is already completed');
    }

    // Update task
    const completed = await one<any>(
      client,
      `update erp.store_keeper_tasks
       set status = 'completed',
           completion_remarks = $1,
           completion_photo_url = $2,
           gate_pass_number = coalesce($3, gate_pass_number),
           completed_at = now(),
           completed_by_user_id = $4,
           updated_at = now()
       where id = $5 and org_id = $6
       returning *`,
      [remarks, photoUrl || null, gatePassNumber || null, auth.userId, id, auth.orgId]
    );

    // If task was a quarantine or RTV movement, execute stock adjustment
    if (task.task_type === 'quarantine_movement' || task.task_type === 'return_to_vendor_gate_pass' || task.task_type === 'scrap_record') {
      await client.query(
        `insert into erp.stock_movements (
          org_id, movement_type, product_id, batch_id, region_id, quantity,
          reference_type, reference_id, performed_by, notes
        ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          auth.orgId,
          task.task_type,
          task.product_id,
          task.batch_id,
          task.region_id,
          task.quantity,
          'store_task',
          task.task_number,
          auth.userId,
          `Completed store task ${task.task_number}: ${remarks}`
        ]
      );
    }

    await audit(
      client,
      'store_task.complete',
      'store_keeper_task',
      id,
      `Store Keeper task ${task.task_number} completed by ${auth.name}`,
      null,
      { taskNumber: task.task_number, taskType: task.task_type, quantity: task.quantity }
    );

    return completed;
  });

  sendData(res, updated);
});
