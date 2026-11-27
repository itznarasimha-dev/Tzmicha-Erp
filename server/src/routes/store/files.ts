import { Router } from 'express';
import { z } from 'zod';
import { getPool } from '../../db/pool.js';
import { AppError } from '../../errors.js';
import { sendData, validateBody, validatedBody } from '../../http.js';
import { uuidSchema } from '../../lib/validation.js';
import { StorageService } from '../../services/storageService.js';

export const storeFilesRouter = Router();
const getStorageService = () => new StorageService(getPool());

// POST /api/store/files/upload - Upload file with metadata and SHA256 validation
const uploadFileSchema = z.object({
  bucketId: z.string().trim().min(1),
  entityType: z.enum([
    'profile_pic',
    'damage_evidence',
    'transit_evidence',
    'purchase_receipt',
    'return_evidence',
    'expense_bill',
    'product_image',
    'challan',
    'invoice_attachment',
    'task_completion_photo',
    'org_logo',
    'payment_proof',
    'quotation_attachment'
  ]),
  entityId: z.string().trim().min(1),
  fileName: z.string().trim().min(1),
  mimeType: z.string().trim().min(1),
  fileBase64: z.string().min(1, 'Base64 file payload is required'),
});

storeFilesRouter.post('/upload', validateBody(uploadFileSchema), async (req, res) => {
  const auth = req.auth!;
  const data = validatedBody<z.infer<typeof uploadFileSchema>>(req);

  // Buffer conversion from base64
  const fileBuffer = Buffer.from(data.fileBase64, 'base64');

  const fileRecord = await getStorageService().uploadAndIndex({
    orgId: auth.orgId,
    bucketId: data.bucketId,
    entityType: data.entityType,
    entityId: data.entityId,
    fileName: data.fileName,
    mimeType: data.mimeType,
    fileBuffer,
    uploaderUserId: auth.userId,
    regionId: auth.regionId || undefined
  });

  sendData(res, fileRecord, 201);
});

// GET /api/store/files/:id/download - Secure download with role and region permission check
storeFilesRouter.get('/:id/download', async (req, res) => {
  const auth = req.auth!;
  const id = uuidSchema.parse(req.params.id);

  const fileRes = await getPool().query<{
    id: string;
    org_id: string;
    bucket_id: string;
    storage_path: string;
    entity_type: string;
    entity_id: string;
    file_name: string;
    mime_type: string;
    region_id: string | null;
  }>(
    `select id, org_id, bucket_id, storage_path, entity_type, entity_id, file_name, mime_type, region_id
     from erp.files
     where id = $1 and org_id = $2 and is_deleted = false`,
    [id, auth.orgId]
  );

  const file = fileRes.rows[0];
  if (!file) throw AppError.notFound('Requested file record not found');

  // Verify access permissions (403 for unauthorized)
  const canAccess = getStorageService().canAccessFile(
    { entityType: file.entity_type, regionId: file.region_id || undefined },
    auth.role,
    auth.regionId || undefined
  );

  if (!canAccess) {
    throw AppError.forbidden('Access denied: You do not have permission to view or download this store document');
  }

  // Return download metadata and simulated signed URL
  sendData(res, {
    fileId: file.id,
    fileName: file.file_name,
    mimeType: file.mime_type,
    storagePath: file.storage_path,
    downloadUrl: `https://${process.env.SUPABASE_URL || 'https://rajvoyfumzdkuqmrnjig.supabase.co'}/storage/v1/object/authenticated/${file.bucket_id}/${file.storage_path}`,
    expiresInSeconds: 900
  });
});
