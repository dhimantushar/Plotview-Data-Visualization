import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Configure PDF.js worker using locally bundled Vite asset
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export interface PdfPagePreview {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Loads a PDF from an ArrayBuffer and extracts thumbnail previews for each page
 */
export async function loadPdfPages(
  fileBuffer: ArrayBuffer,
  maxPages = 20
): Promise<{ totalPages: number; pages: PdfPagePreview[] }> {
  const loadingTask = pdfjsLib.getDocument({ data: fileBuffer });
  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;
  const pagesToLoad = Math.min(totalPages, maxPages);

  const previews: PdfPagePreview[] = [];

  for (let pageNum = 1; pageNum <= pagesToLoad; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    // Render at a sensible thumbnail scale (e.g. max width 600px for thumbnail, higher DPI for full page)
    const viewport = page.getViewport({ scale: 1.0 });
    const scale = Math.min(1.5, 600 / viewport.width);
    const scaledViewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = scaledViewport.width;
    canvas.height = scaledViewport.height;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      // White paper background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvas,
        canvasContext: ctx,
        viewport: scaledViewport
      } as any).promise;

      previews.push({
        pageNumber: pageNum,
        dataUrl: canvas.toDataURL('image/png'),
        width: Math.round(viewport.width),
        height: Math.round(viewport.height)
      });
    }
  }

  return { totalPages, pages: previews };
}

/**
 * Renders a single specific PDF page at high DPI for blueprint tracing
 */
export async function renderPdfPageHighRes(
  fileBuffer: ArrayBuffer,
  pageNumber: number
): Promise<{ dataUrl: string; width: number; height: number }> {
  const loadingTask = pdfjsLib.getDocument({ data: fileBuffer });
  const pdfDoc = await loadingTask.promise;
  const page = await pdfDoc.getPage(pageNumber);

  // High quality 2.0x scale for crisp blueprints up to 2400px wide
  const baseViewport = page.getViewport({ scale: 1.0 });
  const targetScale = Math.min(2.5, Math.max(1.5, 2000 / baseViewport.width));
  const viewport = page.getViewport({ scale: targetScale });

  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Could not initialize canvas context for PDF rendering');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvas,
    canvasContext: ctx,
    viewport
  } as any).promise;

  let dataUrl: string;
  try {
    dataUrl = canvas.toDataURL('image/webp', 0.92);
  } catch {
    dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  }

  return {
    dataUrl,
    width: Math.round(viewport.width),
    height: Math.round(viewport.height)
  };
}
