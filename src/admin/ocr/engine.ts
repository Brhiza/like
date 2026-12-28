import { compressImage } from '../../lib/image.js';

export interface OcrLine {
  text: string;
  score: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx: number;
  cy: number;
  height: number;
}

export type OcrStage = 'loading' | 'recognizing';

interface RawOcrLine {
  text: string;
  mean: number;
  box?: number[][];
}

interface OcrInstance {
  detect: (
    image: string,
    options?: Record<string, unknown>,
  ) => Promise<{ texts: RawOcrLine[]; resizedImageWidth?: number; resizedImageHeight?: number }>;
}

const OCR_MODELS = {
  detectionPath: '/ocr/models/ch_PP-OCRv4_det_infer.onnx',
  recognitionPath: '/ocr/models/ch_PP-OCRv4_rec_infer.onnx',
  dictionaryPath: '/ocr/models/ppocr_keys_v1.txt',
};

let enginePromise: Promise<OcrInstance> | null = null;
let mutexTail: Promise<unknown> = Promise.resolve();

async function getOcrEngine(onStage?: (stage: OcrStage) => void): Promise<OcrInstance> {
  if (!enginePromise) {
    onStage?.('loading');
    enginePromise = (async () => {
      const ort = await import('onnxruntime-web');
      ort.env.wasm.wasmPaths = '/ocr/ort/';
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;

      const { default: Ocr } = await import('@gutenye/ocr-browser');
      return (await Ocr.create({
        models: OCR_MODELS,
        onnxOptions: {
          executionProviders: ['wasm'],
        },
      })) as OcrInstance;
    })().catch((err) => {
      enginePromise = null;
      throw err;
    });
  }
  return enginePromise;
}

function normalizeBox(raw: RawOcrLine, index: number): OcrLine {
  const pts = Array.isArray(raw.box) && raw.box.length > 0 ? raw.box : null;
  if (!pts) {
    const y = index * 24;
    return {
      text: (raw.text || '').trim(),
      score: Number.isFinite(raw.mean) ? raw.mean : 0,
      x1: 0,
      y1: y,
      x2: 100,
      y2: y + 20,
      cx: 50,
      cy: y + 10,
      height: 20,
    };
  }
  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;
  for (const p of pts) {
    const px = Number(p?.[0]) || 0;
    const py = Number(p?.[1]) || 0;
    if (px < x1) x1 = px;
    if (py < y1) y1 = py;
    if (px > x2) x2 = px;
    if (py > y2) y2 = py;
  }
  const height = Math.max(1, y2 - y1);
  return {
    text: (raw.text || '').trim(),
    score: Number.isFinite(raw.mean) ? raw.mean : 0,
    x1,
    y1,
    x2,
    y2,
    cx: (x1 + x2) / 2,
    cy: (y1 + y2) / 2,
    height,
  };
}

/**
 * 串行调用本地 PP-OCRv4 ONNX 引擎（防止 onnxruntime-web 会话并发报错）。
 */
export function recognizeImageFile(
  file: File,
  onStage?: (stage: OcrStage) => void,
): Promise<OcrLine[]> {
  const task = mutexTail.then(async () => {
    const engine = await getOcrEngine(onStage);
    onStage?.('recognizing');
    // 小于 1.5MB 的图直接喂给检测器，避免二次压缩模糊红章覆盖的小字
    const sourceBlob =
      file.size <= 1.5 * 1024 * 1024
        ? file
        : (await compressImage(file, { maxDim: 1600, quality: 0.94 })).blob;
    const url = URL.createObjectURL(sourceBlob);
    try {
      const res = await engine.detect(url);
      const texts = Array.isArray(res?.texts) ? res.texts : [];
      return texts
        .map((line, idx) => normalizeBox(line, idx))
        .filter((line) => line.text.length > 0);
    } finally {
      URL.revokeObjectURL(url);
    }
  });
  mutexTail = task.catch(() => {});
  return task;
}
