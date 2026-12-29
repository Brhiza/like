export interface ImageLike {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export type ImageConstructor<T extends ImageLike> = new (data: {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}) => T;

export interface LineImage<T extends ImageLike = ImageLike> {
  box: number[][];
  image: T;
}

const UNCLIP_RATIO = 1.5;

function cropRegion<T extends ImageLike>(
  source: T,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): T {
  const srcW = source.width;
  const srcData = source.data;
  const cropW = x2 - x1;
  const cropH = y2 - y1;
  const Ctor = source.constructor as ImageConstructor<T>;

  // 竖排文本按原逻辑逆时针旋转 90° 转为横排供识别模型读取
  if (cropH / cropW >= 1.5) {
    const out = new Uint8ClampedArray(cropW * cropH * 4);
    for (let y = 0; y < cropH; y++) {
      const srcRowOff = (y1 + y) * srcW;
      for (let x = 0; x < cropW; x++) {
        const sIdx = (srcRowOff + x1 + x) * 4;
        const dstX = y;
        const dstY = cropW - 1 - x;
        const dIdx = (dstY * cropH + dstX) * 4;
        out[dIdx] = srcData[sIdx];
        out[dIdx + 1] = srcData[sIdx + 1];
        out[dIdx + 2] = srcData[sIdx + 2];
        out[dIdx + 3] = srcData[sIdx + 3];
      }
    }
    return new Ctor({ data: out, width: cropH, height: cropW });
  }

  const out = new Uint8ClampedArray(cropW * cropH * 4);
  const rowBytes = cropW * 4;
  for (let y = 0; y < cropH; y++) {
    const srcStart = ((y1 + y) * srcW + x1) * 4;
    out.set(srcData.subarray(srcStart, srcStart + rowBytes), y * rowBytes);
  }
  return new Ctor({ data: out, width: cropW, height: cropH });
}

/**
 * 零依赖纯 TS 文本行切分（替代 @techstark/opencv-js + js-clipper，省去约 10 MB 依赖）。
 * 基于 8 邻域连通域提取轴对齐包围盒，并按 PP-OCR DB 后处理公式外扩与裁切。
 */
export async function splitIntoLineImages<T extends ImageLike>(
  image: ImageLike,
  sourceImage: T,
): Promise<LineImage<T>[]> {
  const w = image.width;
  const h = image.height;
  const total = w * h;
  if (w <= 0 || h <= 0 || sourceImage.width <= 0 || sourceImage.height <= 0) {
    return [];
  }

  const maskData = image.data;
  const visited = new Uint8Array(total);
  const stack = new Int32Array(total);
  const rx = sourceImage.width / w;
  const ry = sourceImage.height / h;
  const results: LineImage<T>[] = [];

  for (let startIdx = 0; startIdx < total; startIdx++) {
    if (visited[startIdx] || maskData[startIdx * 4] <= 127) continue;

    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;

    let sp = 0;
    visited[startIdx] = 1;
    stack[sp++] = startIdx;

    while (sp > 0) {
      const idx = stack[--sp];
      const y = Math.floor(idx / w);
      const x = idx - y * w;

      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      const yStart = y > 0 ? y - 1 : 0;
      const yEnd = y < h - 1 ? y + 1 : h - 1;
      const xStart = x > 0 ? x - 1 : 0;
      const xEnd = x < w - 1 ? x + 1 : w - 1;

      for (let ny = yStart; ny <= yEnd; ny++) {
        const rowOff = ny * w;
        for (let nx = xStart; nx <= xEnd; nx++) {
          const nIdx = rowOff + nx;
          if (!visited[nIdx] && maskData[nIdx * 4] > 127) {
            visited[nIdx] = 1;
            stack[sp++] = nIdx;
          }
        }
      }
    }

    const bw = maxX - minX;
    const bh = maxY - minY;
    if (Math.min(bw, bh) < 3) continue;

    const area = bw * bh;
    const perimeter = 2 * (bw + bh);
    const distance = (area * UNCLIP_RATIO) / perimeter;

    const expX1 = minX - distance;
    const expY1 = minY - distance;
    const expX2 = maxX + distance;
    const expY2 = maxY + distance;
    if (Math.min(expX2 - expX1, expY2 - expY1) < 5) continue;

    const x1 = Math.max(0, Math.min(sourceImage.width, Math.round(expX1 * rx)));
    const y1 = Math.max(0, Math.min(sourceImage.height, Math.round(expY1 * ry)));
    const x2 = Math.max(0, Math.min(sourceImage.width, Math.round(expX2 * rx)));
    const y2 = Math.max(0, Math.min(sourceImage.height, Math.round(expY2 * ry)));

    const cropW = x2 - x1;
    const cropH = y2 - y1;
    if (cropW <= 3 || cropH <= 3) continue;

    results.push({
      box: [
        [x1, y1],
        [x2, y1],
        [x2, y2],
        [x1, y2],
      ],
      image: cropRegion(sourceImage, x1, y1, x2, y2),
    });
  }

  return results;
}
