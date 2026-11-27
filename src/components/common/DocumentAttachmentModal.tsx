import React, { useState, useRef } from 'react';
import {
  X,
  UploadCloud,
  FileText,
  Image as ImageIcon,
  Trash2,
  Download,
  Eye,
  Camera,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { StoredDocumentAttachment } from '../../types';

interface DocumentAttachmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  entityType: StoredDocumentAttachment['entityType'];
  entityId: string;
  title: string;
  subtitle?: string;
  existingAttachments?: StoredDocumentAttachment[];
  onUpload?: (attachment: StoredDocumentAttachment) => void;
  onDelete?: (id: string) => void;
  readOnly?: boolean;
}

export const DocumentAttachmentModal: React.FC<DocumentAttachmentModalProps> = ({
  isOpen,
  onClose,
  entityType,
  entityId,
  title,
  subtitle,
  existingAttachments = [],
  onUpload,
  onDelete,
  readOnly = false,
}) => {
  const [attachments, setAttachments] = useState<StoredDocumentAttachment[]>(existingAttachments);
  const [selectedPreview, setSelectedPreview] = useState<StoredDocumentAttachment | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploadNotes, setUploadNotes] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsProcessing(true);

    const fileList = Array.from(files);
    fileList.forEach((file) => {
      // Validate file size (< 10MB)
      if (file.size > 10 * 1024 * 1024) {
        showToast(`File ${file.name} exceeds 10MB limit.`);
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        const newAttachment: StoredDocumentAttachment = {
          id: `att-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          entityType,
          entityId,
          fileName: file.name,
          fileType: file.type || 'application/octet-stream',
          fileSize: file.size,
          fileDataUrl: dataUrl,
          uploadedByUserId: 'current-user',
          uploadedByUserName: 'Store Officer / Authorized User',
          uploadedAt: new Date().toISOString(),
          notes: uploadNotes.trim() || undefined,
        };

        setAttachments((prev) => [newAttachment, ...prev]);
        if (onUpload) {
          onUpload(newAttachment);
        }
        showToast(`Uploaded ${file.name} successfully.`);
      };
      reader.readAsDataURL(file);
    });

    setIsProcessing(false);
    setUploadNotes('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDelete = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
    if (selectedPreview?.id === id) setSelectedPreview(null);
    if (onDelete) onDelete(id);
    showToast('Attachment removed.');
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={subtitle || 'Upload, review, and manage verified documents, inspection photos, and receipts.'}
      maxWidth="lg"
    >
      <div className="space-y-4 text-xs">
        {toastMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 flex items-center gap-2 animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{toastMessage}</span>
          </div>
        )}

        {/* Upload Dropzone (if not readOnly) */}
        {!readOnly && (
          <div className="space-y-2">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`p-6 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center gap-2.5 transition-all cursor-pointer ${
                dragOver
                  ? 'border-indigo-500 bg-indigo-50/70'
                  : 'border-slate-300 hover:border-indigo-400 bg-slate-50/50 hover:bg-slate-50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
              />
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shadow-xs">
                {entityType === 'damage_claim' || entityType === 'customer_return' ? (
                  <Camera className="w-6 h-6" />
                ) : (
                  <UploadCloud className="w-6 h-6" />
                )}
              </div>
              <div className="text-center">
                <p className="font-bold text-slate-800 text-xs">
                  Click to upload or drag &amp; drop inspection files
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Images (PNG, JPG, WebP), PDFs, Excel up to 10MB
                </p>
              </div>
            </div>

            <input
              type="text"
              placeholder="Optional caption / inspection remark (e.g. Broken drum seal, outer carton crushed)..."
              value={uploadNotes}
              onChange={(e) => setUploadNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
            />
          </div>
        )}

        {/* Active Attachments Grid */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
              <span>Attached Documents &amp; Photos</span>
              <Badge size="sm" variant="neutral">
                {attachments.length}
              </Badge>
            </span>
            {entityType === 'damage_claim' && (
              <span className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> Photos viewable by Admin &amp; Finance
              </span>
            )}
          </div>

          {attachments.length === 0 ? (
            <div className="p-8 text-center rounded-2xl border border-slate-200 bg-white text-slate-400">
              <ImageIcon className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              <p className="font-medium">No documents or photos attached yet.</p>
              {!readOnly && <p className="text-[11px] text-slate-400 mt-1">Upload files using the area above.</p>}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {attachments.map((att) => {
                const isImage = att.fileType.startsWith('image/');
                return (
                  <div
                    key={att.id}
                    className="p-3 rounded-2xl border border-slate-200 bg-white hover:border-indigo-300 transition-all flex flex-col justify-between group shadow-2xs"
                  >
                    <div>
                      {/* Image Thumbnail or File Icon */}
                      {isImage ? (
                        <div
                          onClick={() => setSelectedPreview(att)}
                          className="w-full h-28 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 mb-2 cursor-pointer relative group/thumb"
                        >
                          <img
                            src={att.fileDataUrl}
                            alt={att.fileName}
                            className="w-full h-full object-cover group-hover/thumb:scale-105 transition-transform"
                          />
                          <div className="absolute inset-0 bg-slate-900/30 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center text-white">
                            <Eye className="w-5 h-5 drop-shadow-md" />
                          </div>
                        </div>
                      ) : (
                        <div className="w-full h-20 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-400 mb-2">
                          <FileText className="w-8 h-8" />
                        </div>
                      )}

                      <div className="font-bold text-slate-900 truncate" title={att.fileName}>
                        {att.fileName}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 mt-0.5">
                        <span>{formatFileSize(att.fileSize)}</span>
                        <span>{new Date(att.uploadedAt).toLocaleDateString('en-IN')}</span>
                      </div>
                      {att.notes && (
                        <p className="text-[10px] text-indigo-900 bg-indigo-50/70 p-1.5 rounded-lg border border-indigo-100 mt-1.5 line-clamp-2">
                          {att.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-100 mt-2">
                      <a
                        href={att.fileDataUrl}
                        download={att.fileName}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                        title="Download"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                      {isImage && (
                        <button
                          type="button"
                          onClick={() => setSelectedPreview(att)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                          title="Preview"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => handleDelete(att.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Large Preview Modal */}
        {selectedPreview && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">{selectedPreview.fileName}</h4>
                  <p className="text-xs text-slate-400">
                    Uploaded by {selectedPreview.uploadedByUserName} on{' '}
                    {new Date(selectedPreview.uploadedAt).toLocaleString('en-IN')}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedPreview(null)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 p-4 overflow-auto flex items-center justify-center bg-slate-950/5">
                <img
                  src={selectedPreview.fileDataUrl}
                  alt={selectedPreview.fileName}
                  className="max-h-[65vh] object-contain rounded-2xl shadow-md"
                />
              </div>
              {selectedPreview.notes && (
                <div className="p-3 bg-indigo-50 border-t border-indigo-100 text-xs text-indigo-950 font-medium">
                  <strong>Notes: </strong> {selectedPreview.notes}
                </div>
              )}
              <div className="p-3 border-t border-slate-200 flex justify-end gap-2 bg-slate-50">
                <a
                  href={selectedPreview.fileDataUrl}
                  download={selectedPreview.fileName}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  <Download className="w-3.5 h-3.5" /> Download Full Resolution
                </a>
                <Button size="sm" variant="outline" onClick={() => setSelectedPreview(null)}>
                  Close Preview
                </Button>
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end pt-3 border-t border-slate-100">
          <Button size="sm" variant="outline" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
};
