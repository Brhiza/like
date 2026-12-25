export function fmtSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, Math.round(bytes || 0))} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function fileToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('读取图片数据失败'));
    reader.readAsDataURL(blob);
  });
}

async function decodeImage(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      return await createImageBitmap(file);
    }
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('图片解码失败'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
}

export interface CompressedImage {
  blob: Blob;
  ext: string;
  mimeType: string;
  originalBytes: number;
  compressedBytes: number;
}

export async function compressImage(
  file: File,
  { maxDim = 1600, quality = 0.84 }: { maxDim?: number; quality?: number } = {},
): Promise<CompressedImage> {
  const bitmap = await decodeImage(file);
  const srcW = bitmap.width;
  const srcH = bitmap.height;
  const scale = Math.max(srcW, srcH) > maxDim ? maxDim / Math.max(srcW, srcH) : 1;
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    if ('close' in bitmap && typeof bitmap.close === 'function') bitmap.close();
    throw new Error('浏览器不支持 Canvas 图像处理');
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  if ('close' in bitmap && typeof bitmap.close === 'function') bitmap.close();

  // Prefer WebP; fall back to JPEG if unsupported
  let targetMime = 'image/webp';
  let ext = 'webp';
  let blob = await canvasToBlob(canvas, targetMime, quality);
  if (!blob || blob.type !== 'image/webp') {
    targetMime = 'image/jpeg';
    ext = 'jpg';
    // Paint white background for transparent PNGs when falling back to JPEG
    const jpegCanvas = document.createElement('canvas');
    jpegCanvas.width = width;
    jpegCanvas.height = height;
    const jctx = jpegCanvas.getContext('2d');
    if (jctx) {
      jctx.fillStyle = '#ffffff';
      jctx.fillRect(0, 0, width, height);
      jctx.drawImage(canvas, 0, 0);
      blob = await canvasToBlob(jpegCanvas, targetMime, 0.85);
    } else {
      blob = await canvasToBlob(canvas, targetMime, 0.85);
    }
  }

  if (!blob) {
    const rawExt = (file.name.split('.').pop() || 'png').toLowerCase();
    return {
      blob: file,
      ext: ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(rawExt) ? rawExt : 'png',
      mimeType: file.type || 'image/png',
      originalBytes: file.size,
      compressedBytes: file.size,
    };
  }

  if (blob.size >= file.size && scale === 1) {
    const rawExt = (file.name.split('.').pop() || 'png').toLowerCase();
    return {
      blob: file,
      ext: ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(rawExt) ? rawExt : 'png',
      mimeType: file.type || targetMime,
      originalBytes: file.size,
      compressedBytes: file.size,
    };
  }

  return {
    blob,
    ext,
    mimeType: blob.type || targetMime,
    originalBytes: file.size,
    compressedBytes: blob.size,
  };
}

export function extractClipboardImage(event: ClipboardEvent | React.ClipboardEvent): File | null {
  const items = event.clipboardData?.items;
  if (!items) return null;
  for (const item of Array.from(items)) {
    if (item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (file) return file;
    }
  }
  return null;
}
