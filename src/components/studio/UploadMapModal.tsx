import React, { useState, useRef } from 'react';
import { UploadCloud, FileImage, FileText, AlertCircle, X, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { loadPdfPages, renderPdfPageHighRes, PdfPagePreview } from '../../utils/pdfRenderer';
import { PdfPageSelectorModal } from './PdfPageSelectorModal';
import { api } from '../../services/api';

interface UploadMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMapLoaded: (mapData: {
    url: string;
    originalFileName: string;
    fileType: string;
    width: number;
    height: number;
    pdfPageNumber?: number;
    totalPdfPages?: number;
    mapName?: string;
    colony?: string;
    createNewLayout?: boolean;
  }) => void | Promise<void>;
  defaultColony?: string;
}

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_CANVAS_DIMENSION = 2560; // Optimal blueprint tracing resolution

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result as string);
    reader.onerror = () => reject(new Error('Failed to read file from disk.'));
    reader.readAsDataURL(file);
  });
}

export const UploadMapModal: React.FC<UploadMapModalProps> = ({
  isOpen,
  onClose,
  onMapLoaded,
  defaultColony = 'Green Valley'
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploadStep, setUploadStep] = useState<string>('');
  const [selectedFileName, setSelectedFileName] = useState<string>('');

  // Map & Colony customization fields
  const [mapName, setMapName] = useState<string>('');
  const [colonyName, setColonyName] = useState<string>(defaultColony);
  const [createNewLayout, setCreateNewLayout] = useState<boolean>(true);

  // PDF modal state
  const [pdfSelectorOpen, setPdfSelectorOpen] = useState(false);
  const [pdfBuffer, setPdfBuffer] = useState<ArrayBuffer | null>(null);
  const [pdfPages, setPdfPages] = useState<PdfPagePreview[]>([]);
  const [totalPdfPages, setTotalPdfPages] = useState(0);
  const [pdfLoading, setPdfLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  if (!isOpen) return null;

  const triggerFileInput = () => {
    if (loading) return;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const validateAndProcessFile = async (file: File) => {
    setError(null);

    // 1. File size validation
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError(`File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the maximum allowed limit of 50 MB.`);
      return;
    }

    const fileType = (file.type || '').toLowerCase();
    const fileName = file.name.toLowerCase();
    const isPdf = fileType === 'application/pdf' || fileName.endsWith('.pdf');
    const isImage = fileType.startsWith('image/') || /\.(png|jpe?g|webp|bmp|gif|svg|tif|tiff)$/i.test(fileName);

    // 2. File type validation
    if (!isImage && !isPdf) {
      setError('Invalid file format. Please upload an architectural blueprint map in PNG, JPG, JPEG, WebP, SVG, BMP, or PDF format.');
      return;
    }

    setSelectedFileName(file.name);
    setLoading(true);

    try {
      if (isPdf) {
        // PDF flow: read ArrayBuffer and generate page previews
        setUploadStep('Loading PDF pages...');
        const buffer = await file.arrayBuffer();
        setPdfBuffer(buffer);
        setPdfSelectorOpen(true);
        setPdfLoading(true);

        const { totalPages, pages } = await loadPdfPages(buffer);
        setTotalPdfPages(totalPages);
        setPdfPages(pages);
        setPdfLoading(false);
      } else {
        // Image flow: instant object URL reading + hardware-accelerated canvas compression
        setUploadStep('Reading image data...');
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();

        img.onload = async () => {
          try {
            const origWidth = img.naturalWidth;
            const origHeight = img.naturalHeight;
            URL.revokeObjectURL(objectUrl);

            if (!origWidth || !origHeight) {
              throw new Error('Could not detect image dimensions. Please check the file.');
            }

            let optimizedDataUrl: string;
            const isSvg = fileName.endsWith('.svg') || fileType.includes('svg');
            const needsResize = !isSvg && (origWidth > MAX_CANVAS_DIMENSION || origHeight > MAX_CANVAS_DIMENSION || file.size > 2 * 1024 * 1024);

            if (needsResize) {
              setUploadStep('Optimizing high-resolution blueprint for fast tracing...');
              const scale = Math.min(1, MAX_CANVAS_DIMENSION / Math.max(origWidth, origHeight));
              const targetW = Math.round(origWidth * scale);
              const targetH = Math.round(origHeight * scale);

              const canvas = document.createElement('canvas');
              canvas.width = targetW;
              canvas.height = targetH;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, 0, 0, targetW, targetH);
                try {
                  optimizedDataUrl = canvas.toDataURL('image/webp', 0.90);
                } catch {
                  optimizedDataUrl = canvas.toDataURL('image/jpeg', 0.90);
                }
              } else {
                optimizedDataUrl = await readFileAsDataUrl(file);
              }
            } else {
              optimizedDataUrl = await readFileAsDataUrl(file);
            }

            // Upload file to server static storage for fast streaming and instant layout sync
            setUploadStep('Uploading blueprint to server...');
            let finalUrl = optimizedDataUrl;
            try {
              const uploadRes = await api.uploadMapImage(optimizedDataUrl, file.name, file.type || 'image/png');
              if (uploadRes && uploadRes.url) {
                finalUrl = uploadRes.url;
              }
            } catch (uploadErr) {
              console.warn('Dedicated upload endpoint failed, continuing with direct data URL storage:', uploadErr);
            }

            // Attach to layout canvas
            setUploadStep('Loading onto canvas...');
            await onMapLoaded({
              url: finalUrl,
              originalFileName: file.name,
              fileType: file.type || 'image/png',
              width: origWidth,
              height: origHeight,
              mapName: mapName.trim() || file.name.replace(/\.[^/.]+$/, ''),
              colony: colonyName.trim() || defaultColony,
              createNewLayout
            });

            setLoading(false);
            onClose();
          } catch (err: any) {
            setLoading(false);
            setError(err.message || 'Failed to process blueprint image. Please try again.');
          }
        };

        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          setLoading(false);
          setError('Failed to parse image data. Please ensure the file is not corrupted.');
        };

        img.src = objectUrl;
      }
    } catch (err: any) {
      setLoading(false);
      setError(err.message || 'An error occurred while processing the uploaded map file.');
    }
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current <= 0) {
      setDragActive(false);
      dragCounter.current = 0;
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragActive) setDragActive(true);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    dragCounter.current = 0;
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndProcessFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndProcessFile(e.target.files[0]);
    }
    e.target.value = '';
  };

  const handlePdfPageSelected = async (pageNumber: number) => {
    if (!pdfBuffer) return;
    setLoading(true);
    setUploadStep('Rendering high-DPI page...');
    try {
      const highRes = await renderPdfPageHighRes(pdfBuffer, pageNumber);
      setPdfSelectorOpen(false);

      setUploadStep('Uploading page to server...');
      let finalUrl = highRes.dataUrl;
      try {
        const uploadRes = await api.uploadMapImage(
          highRes.dataUrl,
          `${selectedFileName}_page${pageNumber}.webp`,
          'image/webp'
        );
        if (uploadRes && uploadRes.url) {
          finalUrl = uploadRes.url;
        }
      } catch (err) {
        console.warn('PDF upload endpoint fallback:', err);
      }

      setUploadStep('Loading onto canvas...');
      await onMapLoaded({
        url: finalUrl,
        originalFileName: selectedFileName,
        fileType: 'application/pdf',
        width: highRes.width,
        height: highRes.height,
        pdfPageNumber: pageNumber,
        totalPdfPages: totalPdfPages,
        mapName: mapName.trim() || selectedFileName.replace(/\.[^/.]+$/, ''),
        colony: colonyName.trim() || defaultColony,
        createNewLayout
      });
      onClose();
    } catch (err: any) {
      setError(`Failed to render PDF page ${pageNumber}: ${err.message}`);
      setPdfSelectorOpen(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-map-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-150"
      >
        <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <UploadCloud className="w-5 h-5" />
              </div>
              <div>
                <h2 id="upload-map-title" className="text-base font-bold text-white tracking-tight">
                  Upload Colony Blueprint Map
                </h2>
                <p className="text-xs text-slate-400">Import blueprint map and assign colony details</p>
              </div>
            </div>
            <button
              onClick={onClose}
              disabled={loading}
              aria-label="Close modal"
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-40"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-4">
            {/* Map Name & Colony Details */}
            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-950/60 rounded-xl border border-slate-800">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Map Name / Version
                </label>
                <input
                  type="text"
                  value={mapName}
                  onChange={(e) => setMapName(e.target.value)}
                  placeholder="e.g. Master Layout Phase 1"
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Colony Name *
                </label>
                <input
                  type="text"
                  value={colonyName}
                  onChange={(e) => setColonyName(e.target.value)}
                  placeholder="e.g. Rosewood Enclave, Green Valley"
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="col-span-2 pt-1 flex items-center gap-2">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createNewLayout}
                    onChange={(e) => setCreateNewLayout(e.target.checked)}
                    className="rounded border-slate-700 text-emerald-600 focus:ring-emerald-500 bg-slate-900"
                  />
                  <span>Create as a new colony map layout</span>
                </label>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-950/60 border border-red-800/80 rounded-xl text-xs text-red-200 flex items-start justify-between gap-2.5 animate-in fade-in">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={triggerFileInput}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-red-900/80 hover:bg-red-800 text-white rounded-lg shrink-0 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Retry
                </button>
              </div>
            )}

            {/* Hidden File Input */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.svg,.bmp,.pdf,image/*,application/pdf"
              onChange={handleFileInputChange}
              className="hidden"
            />

            {/* Drop Zone */}
            <div
              onDragEnter={handleDragEnter}
              onDragLeave={handleDragLeave}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={triggerFileInput}
              className={`relative border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-3 ${
                dragActive
                  ? 'border-emerald-500 bg-emerald-950/40 scale-[1.01]'
                  : 'border-slate-700 bg-slate-950/40 hover:border-slate-600 hover:bg-slate-800/30'
              } ${loading ? 'pointer-events-none opacity-90' : ''}`}
            >
              {loading ? (
                <div className="py-6 flex flex-col items-center gap-3">
                  <Loader2 className="w-10 h-10 text-emerald-400 animate-spin" />
                  <div className="text-center">
                    <p className="text-sm font-semibold text-white">
                      {uploadStep || 'Processing layout map...'}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Fast hardware-accelerated processing in progress
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="w-14 h-14 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-300 shadow-inner group-hover:scale-105 transition-transform pointer-events-none">
                    <UploadCloud className="w-7 h-7 text-emerald-400" />
                  </div>
                  <div className="pointer-events-none">
                    <p className="text-sm font-semibold text-white">
                      Drop blueprint file here, or <span className="text-emerald-400 underline decoration-emerald-500/50">browse files</span>
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Supports PNG, JPG, JPEG, WebP, SVG, BMP, or multi-page PDF up to 50 MB
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* Format badges */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="p-2.5 rounded-xl bg-slate-950/50 border border-slate-800/80 flex items-center gap-2.5 text-xs text-slate-300">
                <FileImage className="w-4 h-4 text-cyan-400 shrink-0" />
                <div>
                  <div className="font-semibold text-white">Fast Image Upload</div>
                  <div className="text-[11px] text-slate-400">Instant client-side scaling & WebP/PNG support</div>
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/50 border border-slate-800/80 flex items-center gap-2.5 text-xs text-slate-300">
                <FileText className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <div className="font-semibold text-white">Architectural PDF</div>
                  <div className="text-[11px] text-slate-400">Page selection & high-DPI tracing</div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-800/80 bg-slate-950/40 flex items-center justify-between">
            <span className="text-xs text-slate-500">
              {loading ? uploadStep : 'Click or drag a file to upload in one step'}
            </span>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-40"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>

      {/* Multi-page PDF page picker */}
      <PdfPageSelectorModal
        isOpen={pdfSelectorOpen}
        fileName={selectedFileName}
        pages={pdfPages}
        totalPages={totalPdfPages}
        loading={pdfLoading}
        onSelectPage={handlePdfPageSelected}
        onClose={() => {
          setPdfSelectorOpen(false);
          setLoading(false);
        }}
      />
    </>
  );
};
