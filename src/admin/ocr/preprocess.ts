export interface RawImageData {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

const SPONSOR_MAX_WIDTH = 960;
const MIN_TALL_RATIO = 1.35;
const MIN_TALL_HEIGHT = 400;
const SCAN_START_RATIO = 0.22;
const MIN_BLANK_BAND_RATIO = 0.25;
const SOLID_ROW_TOLERANCE = 14;
const ROW_SAMPLES = 64;

function isUniformRow(rgba: Uint8ClampedArray, width: number, y: number): boolean {
  const startX = Math.floor(width * 0.04);
  const endX = Math.max(startX + 1, Math.floor(width * 0.96) - 1);
  const span = endX - startX;
  const rowOff = y * width * 4;

  let minR = 255;
  let maxR = 0;
  let minG = 255;
  let maxG = 0;
  let minB = 255;
  let maxB = 0;

  for (let s = 0; s < ROW_SAMPLES; s++) {
    const x = startX + Math.round((span * s) / (ROW_SAMPLES - 1));
    const idx = rowOff + x * 4;
    const r = rgba[idx];
    const g = rgba[idx + 1];
    const b = rgba[idx + 2];
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    if (g < minG) minG = g;
    if (g > maxG) maxG = g;
    if (b < minB) minB = b;
    if (b > maxB) maxB = b;
    if (
      maxR - minR > SOLID_ROW_TOLERANCE ||
      maxG - minG > SOLID_ROW_TOLERANCE ||
      maxB - minB > SOLID_ROW_TOLERANCE
    ) {
      return false;
    }
  }
  return true;
}

export function alignTo32(n: number): number {
  return Math.max(32, Math.ceil(n / 32) * 32);
}

/**
 * 识别竖屏赞赏账单截图下方的大块纯色空白区（兼容浅色 #EDEDED 与深色 #111111），
 * 返回建议裁剪高度；非长图或满屏有内容时原样返回 height。
 */
export function findTrailingBlankCutY(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): number {
  if (width <= 0 || height < MIN_TALL_HEIGHT || height / width < MIN_TALL_RATIO) {
    return height;
  }

  const scanStart = Math.floor(height * SCAN_START_RATIO);
  const minBlankRun = Math.floor(height * MIN_BLANK_BAND_RATIO);
  const tailPad = Math.max(24, Math.round(height * 0.02));

  let seenContent = false;
  for (let y = Math.floor(height * 0.08); y < scanStart; y++) {
    if (!isUniformRow(rgba, width, y)) {
      seenContent = true;
      break;
    }
  }

  let blankStart = -1;
  let blankLen = 0;

  for (let y = scanStart; y < height; y++) {
    const blank = isUniformRow(rgba, width, y);
    if (!blank) {
      seenContent = true;
      blankStart = -1;
      blankLen = 0;
      continue;
    }
    if (!seenContent) continue;

    if (blankStart < 0) {
      blankStart = y;
      blankLen = 1;
    } else {
      blankLen += 1;
    }
    if (blankLen >= minBlankRun) {
      return Math.min(height, blankStart + tailPad);
    }
  }

  return height;
}

async function decodeImageSource(
  file: File,
): Promise<{ source: CanvasImageSource; width: number; height: number; release: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file);
      return {
        source: bmp,
        width: bmp.width,
        height: bmp.height,
        release: () => bmp.close(),
      };
    } catch {
      // 回退 Image 标签解码
    }
  }

  const url = URL.createObjectURL(file);
  const img = new Image();
  try {
    img.src = url;
    await img.decode();
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      release: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

/**
 * 赞赏截图专用预处理：规整宽 <= 960px、自动裁掉下方纯色空白并无缝补齐至 32 的倍数，
 * 避免检测模型内部强制拉伸导致小字重采样模糊，同时跳过二次 PNG 编解码。
 */
export async function prepareSponsorImageData(file: File): Promise<RawImageData> {
  const decoded = await decodeImageSource(file);
  try {
    const scale = decoded.width > SPONSOR_MAX_WIDTH ? SPONSOR_MAX_WIDTH / decoded.width : 1;
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('无法创建离屏画布');
    }
    ctx.drawImage(decoded.source, 0, 0, width, height);
    const full = ctx.getImageData(0, 0, width, height);
    const cutY = findTrailingBlankCutY(full.data, width, height);

    const padW = alignTo32(width);
    const padH = alignTo32(cutY);
    if (padW === width && padH <= height) {
      return {
        data: padH === height ? full.data : full.data.slice(0, width * padH * 4),
        width,
        height: padH,
      };
    }

    const sampleY = Math.max(0, Math.min(height - 1, cutY - 1));
    const sampleIdx = (sampleY * width + Math.floor(width / 2)) * 4;
    const bgR = full.data[sampleIdx];
    const bgG = full.data[sampleIdx + 1];
    const bgB = full.data[sampleIdx + 2];

    const out = new Uint8ClampedArray(padW * padH * 4);
    for (let i = 0; i < out.length; i += 4) {
      out[i] = bgR;
      out[i + 1] = bgG;
      out[i + 2] = bgB;
      out[i + 3] = 255;
    }

    const copyH = Math.min(height, padH);
    const srcRowBytes = width * 4;
    const dstRowBytes = padW * 4;
    for (let y = 0; y < copyH; y++) {
      const srcOff = y * srcRowBytes;
      out.set(full.data.subarray(srcOff, srcOff + srcRowBytes), y * dstRowBytes);
    }

    return { data: out, width: padW, height: padH };
  } finally {
    decoded.release();
  }
}
