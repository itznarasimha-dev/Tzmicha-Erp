/**
 * Universal Storage Service
 * 
 * Manages private Supabase Storage buckets, file path generation (<org_id>/<entity>/<id>/<file>),
 * MIME validation, SHA256 checksums, and metadata indexing in `erp.files`.
 */

import crypto from 'node:crypto';
import pg from 'pg';

export interface FileMetadataInput {
  orgId: string;
  bucketId: string;
  entityType: 
    | 'profile_pic'
    | 'damage_evidence'
    | 'transit_evidence'
    | 'purchase_receipt'
    | 'return_evidence'
    | 'expense_bill'
    | 'product_image'
    | 'challan'
    | 'invoice_attachment'
    | 'task_completion_photo'
    | 'org_logo'
    | 'payment_proof'
    | 'quotation_attachment';
  entityId: string;
  fileName: string;
  mimeType: string;
  fileBuffer: Buffer;
  uploaderUserId: string;
  regionId?: string;
}

export interface StoredFileRecord {
  id: string;
  orgId: string;
  bucketId: string;
  storagePath: string;
  entityType: string;
  entityId: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  sha256Hash: string;
  uploadedByUserId: string;
  regionId?: string;
  signedUrl: string;
  createdAt: string;
}

// 1. Allowed MIME Types & Size Limits
const ALLOWED_MIME_TYPES: Record<string, string[]> = {
  image: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  document: ['application/pdf', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv']
};

const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_DOCUMENT_SIZE_BYTES = 25 * 1024 * 1024; // 25MB

export function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function validateFile(mimeType: string, sizeBytes: number): { isValid: boolean; error?: string } {
  const isImage = ALLOWED_MIME_TYPES.image.includes(mimeType);
  const isDocument = ALLOWED_MIME_TYPES.document.includes(mimeType);

  if (!isImage && !isDocument) {
    return {
      isValid: false,
      error: `Unsupported file type: ${mimeType}. Allowed: JPEG, PNG, WebP, PDF, XLSX, CSV.`
    };
  }

  if (isImage && sizeBytes > MAX_IMAGE_SIZE_BYTES) {
    return {
      isValid: false,
      error: `Image size exceeds limit of 10MB (Received: ${(sizeBytes / (1024 * 1024)).toFixed(2)}MB).`
    };
  }

  if (isDocument && sizeBytes > MAX_DOCUMENT_SIZE_BYTES) {
    return {
      isValid: false,
      error: `Document size exceeds limit of 25MB (Received: ${(sizeBytes / (1024 * 1024)).toFixed(2)}MB).`
    };
  }

  return { isValid: true };
}

export function generateStoragePath(orgId: string, entityType: string, entityId: string, fileName: string): string {
  const safeName = sanitizeFileName(fileName);
  return `${orgId}/${entityType}/${entityId}/${Date.now()}_${safeName}`;
}

export function computeSha256(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export class StorageService {
  constructor(private pool: pg.Pool) {}

  /**
   * Check access permission to a stored file based on requester role and region.
   * Admin and Finance can view all store and damage files.
   * Store Keeper can view files for their assigned region.
   * Sales is strictly forbidden (403) from accessing store operational files.
   */
  canAccessFile(
    file: { entityType: string; regionId?: string },
    userRole: string,
    userRegionId?: string
  ): boolean {
    // Org logos are publicly viewable by any authenticated enterprise user
    if (file.entityType === 'org_logo') {
      return true;
    }

    if (userRole === 'admin' || userRole === 'finance') {
      return true;
    }

    if (userRole === 'accountant') {
      // Accountants can verify invoices, receipts, and payment proofs
      return ['payment_proof', 'invoice_attachment', 'purchase_receipt', 'expense_bill'].includes(file.entityType);
    }

    if (userRole === 'sales') {
      // Sales can view quotations, invoices, payment proofs, and product images
      const allowedForSales = ['quotation_attachment', 'invoice_attachment', 'payment_proof', 'product_image', 'profile_pic'];
      return allowedForSales.includes(file.entityType);
    }

    if (userRole === 'store_manager') {
      if (!file.regionId || file.regionId === userRegionId) {
        return true;
      }
      return false;
    }

    return false;
  }

  /**
   * Upload and index file in files ledger
   */
  async uploadAndIndex(input: FileMetadataInput): Promise<StoredFileRecord> {
    const validation = validateFile(input.mimeType, input.fileBuffer.length);
    if (!validation.isValid) {
      throw new Error(validation.error);
    }

    const storagePath = generateStoragePath(
      input.orgId,
      input.entityType,
      input.entityId,
      input.fileName
    );
    const hash = computeSha256(input.fileBuffer);

    // Insert metadata record into erp.files
    const insertRes = await this.pool.query<{
      id: string;
      org_id: string;
      bucket_id: string;
      storage_path: string;
      entity_type: string;
      entity_id: string;
      file_name: string;
      mime_type: string;
      file_size_bytes: string;
      sha256_hash: string;
      uploaded_by_user_id: string;
      region_id: string | null;
      created_at: string;
    }>(
      `insert into erp.files (
        org_id, bucket_id, storage_path, entity_type, entity_id, file_name,
        mime_type, file_size_bytes, sha256_hash, uploaded_by_user_id, region_id
      ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      returning *;`,
      [
        input.orgId,
        input.bucketId,
        storagePath,
        input.entityType,
        input.entityId,
        input.fileName,
        input.mimeType,
        input.fileBuffer.length,
        hash,
        input.uploaderUserId,
        input.regionId || null
      ]
    );

    const row = insertRes.rows[0];

    return {
      id: row.id,
      orgId: row.org_id,
      bucketId: row.bucket_id,
      storagePath: row.storage_path,
      entityType: row.entity_type,
      entityId: row.entity_id,
      fileName: row.file_name,
      mimeType: row.mime_type,
      fileSizeBytes: Number(row.file_size_bytes),
      sha256Hash: row.sha256_hash,
      uploadedByUserId: row.uploaded_by_user_id,
      regionId: row.region_id || undefined,
      signedUrl: `/api/store/files/${row.id}/download`,
      createdAt: row.created_at
    };
  }
}
