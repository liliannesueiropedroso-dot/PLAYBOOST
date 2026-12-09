import { MAX_IMAGE_BYTES, MAX_TRAILER_BYTES } from './moderation';

export async function processImageUpload16x9(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Formato no válido. Usa JPG, PNG o WebP.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('La imagen supera el límite máximo de 2 MB.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Archivo de imagen dañado o inválido.'));
      img.onload = () => {
        const targetW = 960;
        const targetH = 540; // strict 16:9
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo inicializar el procesador gráfico.'));
          return;
        }
        // Cover-crop center to 16:9
        const srcRatio = img.width / img.height;
        const dstRatio = targetW / targetH;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (srcRatio > dstRatio) {
          sw = img.height * dstRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / dstRatio;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
        const encodeWithinLimit = (sourceCanvas: HTMLCanvasElement): string => {
          const qualities = [0.8, 0.65, 0.5, 0.38];
          for (const q of qualities) {
            const webp = sourceCanvas.toDataURL('image/webp', q);
            if (webp.length <= 280000) return webp;
          }
          for (const q of qualities) {
            const jpg = sourceCanvas.toDataURL('image/jpeg', q);
            if (jpg.length <= 280000) return jpg;
          }
          const smaller = document.createElement('canvas');
          smaller.width = 640;
          smaller.height = 360;
          const sCtx = smaller.getContext('2d');
          if (sCtx) {
            sCtx.drawImage(sourceCanvas, 0, 0, 640, 360);
            return smaller.toDataURL('image/jpeg', 0.6);
          }
          return sourceCanvas.toDataURL('image/jpeg', 0.35);
        };
        resolve(encodeWithinLimit(canvas));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function processTrailerFile(file: File): Promise<string> {
  if (!['video/mp4', 'video/webm'].includes(file.type)) {
    throw new Error('El tráiler debe ser un archivo MP4 o WebM.');
  }
  if (file.size > MAX_TRAILER_BYTES) {
    throw new Error('El tráiler supera el máximo de 50 MB.');
  }
  if (file.size > 440 * 1024) {
    // Firestore documents have a 1MB limit; for large MP4s use Firebase Storage / CDN URL
    throw new Error(
      'Para archivos de video mayores a 440 KB en Firestore, pega la URL directa de tu MP4/CDN o YouTube.',
    );
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el video.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

export function extractYouTubeEmbedUrl(url: string): string | null {
  if (!url) return null;
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
  );
  if (!match) return null;
  return `https://www.youtube.com/embed/${match[1]}?autoplay=1&mute=1&loop=1&playlist=${match[1]}&controls=0&modestbranding=1`;
}

export function isDirectVideoUrl(url: string): boolean {
  if (!url) return false;
  return (
    url.startsWith('data:video/') ||
    /\.(mp4|webm|ogg)(\?.*)?$/i.test(url) ||
    url.startsWith('blob:')
  );
}

export async function computeSha256Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic hash for non-WebCrypto test envs
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = (Math.imul(31, h) + text.charCodeAt(i)) | 0;
  }
  return Math.abs(h).toString(16).padStart(16, '0');
}
