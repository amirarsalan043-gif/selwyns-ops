import { domToPng } from 'modern-screenshot';
import { jsPDF } from 'jspdf';

/**
 * Captures ONLY the exact Selwyns EOD Report card element pixel-for-pixel
 * (exact dark blue #0D254F header, rounded border, green/red cells, Standby,
 * Eco Team & Legend) and downloads directly to the user's local folder.
 */
export async function downloadExactEodPdf(cardElement, dateIso, { chooseFolder = false } = {}) {
  if (!cardElement) {
    throw new Error('EOD sheet element not found');
  }

  const pngDataUrl = await domToPng(cardElement, {
    scale: 2,
    backgroundColor: '#ffffff',
  });

  const img = new Image();
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
    img.src = pngDataUrl;
  });

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 6;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;

  const ratio = Math.min(maxW / img.width, maxH / img.height);
  const drawW = img.width * ratio;
  const drawH = img.height * ratio;
  const x = (pageW - drawW) / 2;
  const y = margin;

  doc.addImage(pngDataUrl, 'PNG', x, y, drawW, drawH, undefined, 'FAST');

  const safeDate = dateIso || new Date().toISOString().slice(0, 10);
  const fileName = `Selwyns-EOD-Report-${safeDate}.pdf`;

  // Optional native "Save to Local Folder..." picker in Chrome/Edge
  if (chooseFolder && typeof window.showSaveFilePicker === 'function') {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: fileName,
        types: [
          {
            description: 'PDF Document',
            accept: { 'application/pdf': ['.pdf'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(doc.output('blob'));
      await writable.close();
      return { fileName, savedViaPicker: true };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { fileName, cancelled: true };
      }
      // Fall back to standard download if picker isn't permitted
    }
  }

  doc.save(fileName);
  return { fileName, savedViaPicker: false };
}
