import { domToPng } from 'modern-screenshot';
import { jsPDF } from 'jspdf';

/**
 * Captures ONLY the exact on-screen Selwyns EOD Report card element
 * pixel-for-pixel (preserving exact dark blue #0D254F header, rounded border,
 * green/red status cells, Standby, Eco Team & Legend) and exports a crisp 1-page landscape PDF.
 */
export async function generateExactCardPdf(cardElement, dateIso) {
  if (!cardElement) {
    throw new Error('EOD sheet element not found');
  }

  // Capture at 2x retina scale using browser-native rendering (supports Tailwind v4 colors cleanly)
  const pngDataUrl = await domToPng(cardElement, {
    scale: 2,
    backgroundColor: '#ffffff',
  });

  // Measure image natural aspect ratio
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

  doc.save(fileName);
  const dataUrl = doc.output('datauristring');

  return { fileName, dataUrl };
}
