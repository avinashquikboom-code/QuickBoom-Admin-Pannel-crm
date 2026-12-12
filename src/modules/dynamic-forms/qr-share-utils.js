import QRCode from 'qrcode';

export function getPublicFormUrl(slug) {
  if (!slug) return '';
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/forms/${slug}`;
  }
  const base = (
    process.env.NEXT_PUBLIC_PUBLIC_FORM_ORIGIN || 'https://hopkid.com'
  ).replace(/\/$/, '');
  return `${base}/forms/${slug}`;
}

export function buildDefaultWhatsAppMessage(formName, publicUrl) {
  return `Hello! HOPKID invites you to register for our ${formName}.

Please complete the registration form using the link below:

${publicUrl}

Thank you,
HOPKID – Little Laugh, Big Smiles!`;
}

export async function generateQrPngDataUrl(
  url,
  { size = 1024, includeLogo = true } = {},
) {
  const canvas = document.createElement('canvas');
  await QRCode.toCanvas(canvas, url, {
    width: size,
    margin: 4,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });

  if (includeLogo) {
    try {
      const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = '/app_logo.png';
      });

      const ctx = canvas.getContext('2d');
      if (ctx) {
        const padSize = Math.round(size * 0.2);
        const logoSize = Math.round(size * 0.15);
        const padX = Math.round((size - padSize) / 2);
        const padY = Math.round((size - padSize) / 2);
        const radius = Math.round(padSize * 0.18);

        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(padX, padY, padSize, padSize, radius);
        ctx.fill();
        ctx.lineWidth = Math.max(2, Math.round(size * 0.004));
        ctx.strokeStyle = '#e2e8f0';
        ctx.stroke();

        const logoX = Math.round((size - logoSize) / 2);
        const logoY = Math.round((size - logoSize) / 2);
        ctx.drawImage(img, logoX, logoY, logoSize, logoSize);
        ctx.restore();
      }
    } catch {
      // Fallback cleanly to plain high-ECC QR if logo fails to load
    }
  }

  return canvas.toDataURL('image/png');
}

export async function generateQrSvgString(url) {
  return QRCode.toString(url, {
    type: 'svg',
    margin: 4,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

export function triggerDownload(href, filename) {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadQrAsPng(url, slug, includeLogo = true) {
  const dataUrl = await generateQrPngDataUrl(url, { size: 1200, includeLogo });
  triggerDownload(dataUrl, `${slug || 'form'}-qr.png`);
}

export async function downloadQrAsSvg(url, slug) {
  const svg = await generateQrSvgString(url);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  triggerDownload(blobUrl, `${slug || 'form'}-qr.svg`);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

export async function copyQrPngToClipboard(dataUrl) {
  if (!navigator.clipboard || typeof window.ClipboardItem === 'undefined') {
    throw new Error('Image clipboard copy is not supported in this browser.');
  }
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
}
