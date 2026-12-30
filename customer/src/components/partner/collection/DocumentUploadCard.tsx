import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  MAX_KYC_DOCUMENT_BYTES,
  type KycDocumentSide,
  type KycDocumentType,
} from '@pathline/validation';
import { collectionOnboardingService } from '../../../services/collectionOnboardingService';
import { docSlotKey, type DocumentUploadMap, type UploadedDocumentState } from './types';

export interface DocumentSlotDescriptor {
  documentType: KycDocumentType;
  title: string;
  description: string;
  helperNote?: string;
  acceptedExtensions: readonly string[];
  acceptAttr: string;
  formatsLabel: string;
  Icon: LucideIcon;
  supportsFrontBack: boolean;
  required: boolean;
  disabled?: boolean;
  disabledReason?: string;
}

interface DocumentUploadCardProps {
  descriptor: DocumentSlotDescriptor;
  docsMap: DocumentUploadMap;
  onUploaded: (doc: UploadedDocumentState) => void;
  onRemoved: (slotKey: string, doc?: UploadedDocumentState) => void;
}

interface SlotProgressState {
  uploading: boolean;
  percent: number;
  error: string | null;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

export function DocumentUploadCard({
  descriptor,
  docsMap,
  onUploaded,
  onRemoved,
}: DocumentUploadCardProps) {
  const [mode, setMode] = useState<'COMBINED' | 'FRONT_BACK'>('COMBINED');
  const [slotStates, setSlotStates] = useState<Record<string, SlotProgressState>>({});
  const [dragOverSide, setDragOverSide] = useState<KycDocumentSide | null>(null);
  const [previewDoc, setPreviewDoc] = useState<UploadedDocumentState | null>(null);

  const singleInputRef = useRef<HTMLInputElement | null>(null);
  const frontInputRef = useRef<HTMLInputElement | null>(null);
  const backInputRef = useRef<HTMLInputElement | null>(null);

  const activeSides: KycDocumentSide[] =
    descriptor.supportsFrontBack && mode === 'FRONT_BACK' ? ['FRONT', 'BACK'] : ['SINGLE'];

  const setSideState = (side: KycDocumentSide, next: SlotProgressState) => {
    setSlotStates((prev) => ({ ...prev, [side]: next }));
  };

  const handleFileSelected = async (file: File | undefined, side: KycDocumentSide) => {
    if (!file || descriptor.disabled) return;
    const ext = getExtension(file.name);
    const allowedExts =
      descriptor.supportsFrontBack && mode === 'FRONT_BACK'
        ? ['.jpg', '.jpeg', '.png', '.pdf']
        : descriptor.acceptedExtensions;

    if (!allowedExts.includes(ext)) {
      setSideState(side, {
        uploading: false,
        percent: 0,
        error: `Unsupported format (${ext || 'unknown'}). Use ${allowedExts.join(', ').toUpperCase()}.`,
      });
      return;
    }

    if (file.size === 0) {
      setSideState(side, { uploading: false, percent: 0, error: 'Selected file is empty.' });
      return;
    }

    if (file.size > MAX_KYC_DOCUMENT_BYTES) {
      setSideState(side, {
        uploading: false,
        percent: 0,
        error: `File exceeds the ${Math.round(MAX_KYC_DOCUMENT_BYTES / (1024 * 1024))} MB limit.`,
      });
      return;
    }

    const currentKey = docSlotKey(descriptor.documentType, side);
    if (slotStates[side]?.uploading) return;

    setSideState(side, { uploading: true, percent: 5, error: null });

    try {
      const previous = docsMap[currentKey];
      const response = await collectionOnboardingService.uploadDocument({
        file,
        documentType: descriptor.documentType,
        side,
        onProgress: (percent) => {
          setSlotStates((prev) => ({
            ...prev,
            [side]: { uploading: true, percent, error: null },
          }));
        },
      });

      if (previous) {
        onRemoved(currentKey, previous);
      }

      const previewUrl =
        response.mimeType.startsWith('image/') || response.mimeType === 'application/pdf'
          ? URL.createObjectURL(file)
          : undefined;

      onUploaded({
        uploadToken: response.uploadToken,
        documentType: response.documentType,
        side: response.side,
        originalName: response.originalName,
        mimeType: response.mimeType,
        sizeBytes: response.sizeBytes,
        previewUrl,
      });

      setSideState(side, { uploading: false, percent: 100, error: null });
    } catch (err) {
      setSideState(side, {
        uploading: false,
        percent: 0,
        error: err instanceof Error ? err.message : 'Upload failed. Click Browse to retry.',
      });
    }
  };

  const handleModeSwitch = (nextMode: 'COMBINED' | 'FRONT_BACK') => {
    if (nextMode === mode) return;
    // Clear existing uploads for conflicting sides cleanly
    for (const s of activeSides) {
      const k = docSlotKey(descriptor.documentType, s);
      if (docsMap[k]) {
        onRemoved(k, docsMap[k]);
      }
    }
    setSlotStates({});
    setMode(nextMode);
  };

  const Icon = descriptor.Icon;

  return (
    <>
      <div
        className={`flex h-full flex-col justify-between rounded-[16px] border p-4 transition-colors ${
          descriptor.disabled
            ? 'border-[#E5E7EB] bg-[#F8FAFC] opacity-70'
            : 'border-[#E7DCC1] bg-[#FFFCF2]/60 hover:border-[#FDEC00]'
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF4CC] text-[#A16207]">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                descriptor.disabled
                  ? 'bg-[#F2F4F7] text-[#667085]'
                  : descriptor.required
                    ? 'bg-[#FEF3C7] text-[#9A6B12]'
                    : 'bg-[#F2F4F7] text-[#475467]'
              }`}
            >
              {descriptor.disabled
                ? 'Not Required'
                : descriptor.required
                  ? 'Required'
                  : 'Optional'}
            </span>
          </div>

          <h3 className="mt-3 font-heading text-sm font-bold text-[#101828]">
            {descriptor.title}
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-[#667085]">
            {descriptor.description}
          </p>

          {descriptor.helperNote ? (
            <p className="mt-1.5 rounded-[8px] bg-white px-2.5 py-1.5 text-[11px] leading-snug text-[#475467] ring-1 ring-[#E5E7EB]">
              {descriptor.helperNote}
            </p>
          ) : null}

          {descriptor.supportsFrontBack && !descriptor.disabled ? (
            <div className="mt-3 grid grid-cols-2 gap-1 rounded-[10px] border border-[#E5E7EB] bg-white p-1">
              <button
                type="button"
                onClick={() => handleModeSwitch('COMBINED')}
                className={`rounded-[7px] px-2 py-1 text-[11px] font-bold transition-colors ${
                  mode === 'COMBINED'
                    ? 'bg-[#FFF4CC] text-[#9A6B12]'
                    : 'text-[#667085] hover:text-[#101828]'
                }`}
              >
                Combined PDF
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('FRONT_BACK')}
                className={`rounded-[7px] px-2 py-1 text-[11px] font-bold transition-colors ${
                  mode === 'FRONT_BACK'
                    ? 'bg-[#FFF4CC] text-[#9A6B12]'
                    : 'text-[#667085] hover:text-[#101828]'
                }`}
              >
                Front + Back
              </button>
            </div>
          ) : null}
        </div>

        <div className="mt-3.5 space-y-2.5">
          {descriptor.disabled ? (
            <div className="rounded-[12px] border border-dashed border-[#D0D5DD] bg-white p-3.5 text-center text-xs text-[#667085]">
              {descriptor.disabledReason || 'Not required for selected license declaration.'}
            </div>
          ) : (
            activeSides.map((side) => {
              const key = docSlotKey(descriptor.documentType, side);
              const uploaded = docsMap[key];
              const progress = slotStates[side];
              const inputRef =
                side === 'FRONT'
                  ? frontInputRef
                  : side === 'BACK'
                    ? backInputRef
                    : singleInputRef;
              const sideLabel =
                side === 'FRONT' ? 'Front Side' : side === 'BACK' ? 'Back Side' : null;
              const isPhotoThumb =
                uploaded &&
                uploaded.mimeType.startsWith('image/') &&
                uploaded.previewUrl;

              return (
                <div key={key}>
                  <input
                    ref={inputRef}
                    type="file"
                    accept={descriptor.acceptAttr}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handleFileSelected(f, side);
                    }}
                    className="sr-only"
                  />

                  {uploaded ? (
                    <div className="rounded-[12px] border border-[#15803D]/30 bg-white p-3">
                      <div className="flex items-start gap-2.5">
                        {isPhotoThumb ? (
                          <img
                            src={uploaded.previewUrl}
                            alt={uploaded.originalName}
                            className="h-11 w-11 shrink-0 rounded-[8px] border border-[#E5E7EB] object-cover"
                          />
                        ) : (
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-[#F0FDF4] text-[#15803D]">
                            {uploaded.mimeType.startsWith('image/') ? (
                              <ImageIcon className="h-4 w-4" />
                            ) : (
                              <FileText className="h-4 w-4" />
                            )}
                          </span>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                            <span className="truncate text-[11px] font-bold text-[#15803D]">
                              {sideLabel ? `${sideLabel} Uploaded` : 'Uploaded'}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs font-semibold text-[#101828]">
                            {uploaded.originalName}
                          </p>
                          <p className="text-[10.5px] text-[#667085]">
                            {formatFileSize(uploaded.sizeBytes)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#F2F4F7] pt-2">
                        {uploaded.previewUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(uploaded)}
                            className="inline-flex h-7 items-center gap-1 rounded-[7px] bg-[#FFF4CC] px-2.5 text-[11px] font-bold text-[#9A6B12] hover:bg-[#FDEC00] hover:text-[#101828]"
                          >
                            <Eye className="h-3 w-3" />
                            <span>Preview</span>
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => inputRef.current?.click()}
                          className="inline-flex h-7 items-center gap-1 rounded-[7px] border border-[#E5E7EB] bg-white px-2.5 text-[11px] font-semibold text-[#344054] hover:border-[#FDEC00]"
                        >
                          <RefreshCw className="h-3 w-3" />
                          <span>Replace</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (uploaded.previewUrl) URL.revokeObjectURL(uploaded.previewUrl);
                            onRemoved(key, uploaded);
                          }}
                          className="inline-flex h-7 items-center gap-1 rounded-[7px] border border-[#FCA5A5] bg-[#FEF2F2] px-2.5 text-[11px] font-semibold text-[#DC2626] hover:bg-[#FEE2E2]"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverSide(side);
                      }}
                      onDragLeave={() => setDragOverSide(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverSide(null);
                        const dropped = e.dataTransfer.files?.[0];
                        void handleFileSelected(dropped, side);
                      }}
                      className={`rounded-[12px] border-2 border-dashed p-3.5 text-center transition-colors ${
                        dragOverSide === side
                          ? 'border-[#FDEC00] bg-[#FFF4CC]/50'
                          : 'border-[#E2D6B8] bg-white hover:border-[#FDEC00]'
                      }`}
                    >
                      {sideLabel ? (
                        <p className="mb-1 text-[11px] font-bold tracking-wide text-[#9A6B12] uppercase">
                          {sideLabel}
                        </p>
                      ) : null}
                      <span className="mb-1.5 inline-flex items-center rounded-full border border-[#FCD34D] bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">
                        Pending to upload
                      </span>

                      {progress?.uploading ? (
                        <div className="space-y-2 py-1">
                          <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#9A6B12]">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Uploading {progress.percent}%</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F2F4F7]">
                            <div
                              style={{ width: `${progress.percent}%` }}
                              className="h-full bg-[#FDEC00] transition-all"
                            />
                          </div>
                        </div>
                      ) : (
                        <>
                          <UploadCloud
                            className="mx-auto h-6 w-6 text-[#A16207]"
                            aria-hidden="true"
                          />
                          <p className="mt-1.5 text-xs font-medium text-[#475467]">
                            Drag & drop file here or
                          </p>
                          <button
                            type="button"
                            onClick={() => inputRef.current?.click()}
                            className="mt-2 inline-flex h-8 items-center justify-center rounded-[8px] border border-[#FDEC00]/50 bg-[#FFF4CC] px-3.5 text-xs font-bold text-[#101828] transition-colors hover:bg-[#FDEC00]"
                          >
                            Browse Files
                          </button>
                          <p className="mt-2 text-[10.5px] text-[#667085]">
                            {descriptor.formatsLabel} · Max 5 MB
                          </p>
                        </>
                      )}

                      {progress?.error ? (
                        <p className="mt-2 flex items-center justify-center gap-1 text-[11px] font-medium text-[#DC2626]">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>{progress.error}</span>
                        </p>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Secure Local Preview Modal */}
      {previewDoc && previewDoc.previewUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewDoc.originalName}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/70 p-4 backdrop-blur-xs"
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[18px] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3.5">
              <div className="min-w-0">
                <p className="truncate font-heading text-sm font-bold text-[#101828]">
                  {previewDoc.originalName}
                </p>
                <p className="text-[11px] text-[#667085]">
                  {formatFileSize(previewDoc.sizeBytes)} · Encrypted Private Upload Verified
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                aria-label="Close preview"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#475467] hover:bg-[#F8FAFC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#F8FAFC] p-4">
              {previewDoc.mimeType.startsWith('image/') ? (
                <img
                  src={previewDoc.previewUrl}
                  alt={previewDoc.originalName}
                  className="mx-auto max-h-[68vh] rounded-lg object-contain"
                />
              ) : (
                <iframe
                  title={previewDoc.originalName}
                  src={previewDoc.previewUrl}
                  className="h-[68vh] w-full rounded-lg border border-[#E5E7EB] bg-white"
                />
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
