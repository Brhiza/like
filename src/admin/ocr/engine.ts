import { compressImage } from '../../lib/image.js';
import { prepareSponsorImageData, type RawImageData } from './preprocess.js';

declare const __OCR_MODELS_VERSION__: string | undefined;
declare const __ORT_WEB_VERSION__: string | undefined;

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
    image: string | RawImageData,
    options?: Record<string, unknown>,
  ) => Promise<{ texts: RawOcrLine[]; resizedImageWidth?: number; resizedImageHeight?: number }>;
}

interface OcrAssetSpec {
  id: 'det' | 'rec' | 'dict' | 'wasm' | 'mjs';
  localPath: string;
  npmPath: string;
  mimeType: string;
}

const MODELS_VERSION =
  typeof __OCR_MODELS_VERSION__ === 'string' ? __OCR_MODELS_VERSION__ : '1.4.2';
const ORT_VERSION = typeof __ORT_WEB_VERSION__ === 'string' ? __ORT_WEB_VERSION__ : '1.31.1';
const CACHE_PREFIX = 'like-ocr-';
const CACHE_NAME = `like-ocr-v2-${MODELS_VERSION}-${ORT_VERSION}`;

const ASSET_SPECS: readonly OcrAssetSpec[] = [
  {
    id: 'det',
    localPath: '/ocr/models/ch_PP-OCRv4_det_infer.onnx',
    npmPath: `@gutenye/ocr-models@${MODELS_VERSION}/assets/ch_PP-OCRv4_det_infer.onnx`,
    mimeType: 'application/octet-stream',
  },
  {
    id: 'rec',
    localPath: '/ocr/models/ch_PP-OCRv4_rec_infer.onnx',
    npmPath: `@gutenye/ocr-models@${MODELS_VERSION}/assets/ch_PP-OCRv4_rec_infer.onnx`,
    mimeType: 'application/octet-stream',
  },
  {
    id: 'dict',
    localPath: '/ocr/models/ppocr_keys_v1.txt',
    npmPath: `@gutenye/ocr-models@${MODELS_VERSION}/assets/ppocr_keys_v1.txt`,
    mimeType: 'text/plain; charset=utf-8',
  },
  {
    id: 'wasm',
    localPath: '/ocr/ort/ort-wasm-simd-threaded.wasm',
    npmPath: `onnxruntime-web@${ORT_VERSION}/dist/ort-wasm-simd-threaded.wasm`,
    mimeType: 'application/wasm',
  },
  {
    id: 'mjs',
    localPath: '/ocr/ort/ort-wasm-simd-threaded.mjs',
    npmPath: `onnxruntime-web@${ORT_VERSION}/dist/ort-wasm-simd-threaded.mjs`,
    mimeType: 'text/javascript',
  },
];

const CDN_MIRRORS = [
  'https://cdn.jsdmirror.com/npm/',
  'https://jsd.onmicrosoft.cn/npm/',
] as const;

let enginePromise: Promise<OcrInstance> | null = null;
let warmupPromise: Promise<void> | null = null;
let mutexTail: Promise<unknown> = Promise.resolve();
let ortBlobUrls: { wasm: string; mjs: string } | null = null;
let cacheCleaned = false;
const assetPromises = new Map<OcrAssetSpec['id'], Promise<Blob>>();

function shouldPreferCdn(): boolean {
  if (typeof window === 'undefined') return false;
  if ((window as { __LIKE_OCR_FORCE_CDN__?: boolean }).__LIKE_OCR_FORCE_CDN__) return true;
  return !/^(localhost|127\.0\.0\.1|\[\:\:1\])$/i.test(window.location.hostname);
}

function buildCandidates(spec: OcrAssetSpec): Array<{ url: string; timeoutMs: number }> {
  const cdnEntries = CDN_MIRRORS.map((base) => ({
    url: `${base}${spec.npmPath}`,
    timeoutMs: 10_000,
  }));
  const localEntry = { url: spec.localPath, timeoutMs: 30_000 };
  return shouldPreferCdn() ? [...cdnEntries, localEntry] : [localEntry, ...cdnEntries];
}

async function openOcrCache(): Promise<Cache | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    if (!cacheCleaned) {
      cacheCleaned = true;
      void caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
              .map((k) => caches.delete(k)),
          ),
        )
        .catch(() => {});
    }
    return cache;
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      mode: /^https?:/i.test(url) ? 'cors' : 'same-origin',
      credentials: 'omit',
      signal: controller.signal,
    });
  } finally {
    globalThis.clearTimeout(timer);
  }
}

function fetchOcrAssetBlob(spec: OcrAssetSpec): Promise<Blob> {
  const existing = assetPromises.get(spec.id);
  if (existing) return existing;

  const task = (async () => {
    const cache = await openOcrCache();
    if (cache) {
      try {
        const hit = await cache.match(spec.localPath);
        if (hit && hit.ok) {
          const buf = await hit.arrayBuffer();
          if (buf.byteLength >= 1024) {
            return new Blob([buf], { type: spec.mimeType });
          }
        }
      } catch {
        // 缓存读取失败则回退网络拉取
      }
    }

    const candidates = buildCandidates(spec);
    let lastErr: unknown = null;
    for (const candidate of candidates) {
      try {
        const res = await fetchWithTimeout(candidate.url, candidate.timeoutMs);
        if (!res.ok || res.status !== 200) {
          lastErr = new Error(`HTTP ${res.status} (${candidate.url})`);
          continue;
        }
        const buf = await res.arrayBuffer();
        if (buf.byteLength < 1024) {
          lastErr = new Error(`资源异常过小 (${buf.byteLength}B, ${candidate.url})`);
          continue;
        }
        const blob = new Blob([buf], { type: spec.mimeType });
        if (cache) {
          void cache
            .put(
              spec.localPath,
              new Response(blob.slice(0), {
                headers: { 'Content-Type': spec.mimeType },
              }),
            )
            .catch(() => {});
        }
        return blob;
      } catch (err) {
        lastErr = err;
      }
    }

    throw new Error(
      `OCR 资源 ${spec.id} 下载失败：${lastErr instanceof Error ? lastErr.message : String(lastErr)}`,
    );
  })().catch((err) => {
    assetPromises.delete(spec.id);
    throw err;
  });

  assetPromises.set(spec.id, task);
  return task;
}

async function fetchAllAssetBlobs(): Promise<Record<OcrAssetSpec['id'], Blob>> {
  const entries = await Promise.all(
    ASSET_SPECS.map(async (spec) => [spec.id, await fetchOcrAssetBlob(spec)] as const),
  );
  return Object.fromEntries(entries) as Record<OcrAssetSpec['id'], Blob>;
}

/**
 * 静默预下载 OCR 模型与运行文件至浏览器 Cache API，失败静默忽略且与正式识别共享去重 Promise。
 */
export function warmupOcrAssets(): Promise<void> {
  if (warmupPromise || enginePromise) return warmupPromise ?? Promise.resolve();
  warmupPromise = fetchAllAssetBlobs()
    .then(() => {})
    .catch(() => {})
    .finally(() => {
      warmupPromise = null;
    });
  return warmupPromise;
}

async function getOcrEngine(onStage?: (stage: OcrStage) => void): Promise<OcrInstance> {
  if (!enginePromise) {
    onStage?.('loading');
    enginePromise = (async () => {
      const blobs = await fetchAllAssetBlobs();
      const detUrl = URL.createObjectURL(blobs.det);
      const recUrl = URL.createObjectURL(blobs.rec);
      const dictUrl = URL.createObjectURL(blobs.dict);
      const wasmUrl = URL.createObjectURL(blobs.wasm);
      const mjsUrl = URL.createObjectURL(blobs.mjs);
      ortBlobUrls = { wasm: wasmUrl, mjs: mjsUrl };

      try {
        const ort = await import('onnxruntime-web');
        ort.env.wasm.wasmPaths = { mjs: mjsUrl, wasm: wasmUrl };
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.proxy = false;

        const { default: Ocr } = await import('@gutenye/ocr-browser');
        return (await Ocr.create({
          models: {
            detectionPath: detUrl,
            recognitionPath: recUrl,
            dictionaryPath: dictUrl,
          },
          onnxOptions: {
            executionProviders: ['wasm'],
          },
        })) as OcrInstance;
      } finally {
        URL.revokeObjectURL(detUrl);
        URL.revokeObjectURL(recUrl);
        URL.revokeObjectURL(dictUrl);
      }
    })().catch((err) => {
      if (ortBlobUrls) {
        URL.revokeObjectURL(ortBlobUrls.wasm);
        URL.revokeObjectURL(ortBlobUrls.mjs);
        ortBlobUrls = null;
      }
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

export interface RecognizeOptions {
  mode?: 'sponsor' | 'donation';
}

/**
 * 串行调用本地 PP-OCRv4 ONNX 引擎（防止 onnxruntime-web 会话并发报错）。
 * 赞赏模式默认自动裁掉长图下方纯色空白并直传像素对象，跳过二次 PNG 编解码。
 */
export function recognizeImageFile(
  file: File,
  onStage?: (stage: OcrStage) => void,
  options?: RecognizeOptions,
): Promise<OcrLine[]> {
  const task = mutexTail.then(async () => {
    const engine = await getOcrEngine(onStage);
    onStage?.('recognizing');

    let res: { texts: RawOcrLine[] };
    if (options?.mode === 'sponsor') {
      try {
        const prepared = await prepareSponsorImageData(file);
        res = await engine.detect(prepared);
      } catch {
        const fallbackUrl = URL.createObjectURL(file);
        try {
          res = await engine.detect(fallbackUrl);
        } finally {
          URL.revokeObjectURL(fallbackUrl);
        }
      }
    } else {
      // 小于 1.5MB 的图直接喂给检测器，避免二次压缩模糊红章覆盖的小字
      const sourceBlob =
        file.size <= 1.5 * 1024 * 1024
          ? file
          : (await compressImage(file, { maxDim: 1600, quality: 0.94 })).blob;
      const url = URL.createObjectURL(sourceBlob);
      try {
        res = await engine.detect(url);
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    const texts = Array.isArray(res?.texts) ? res.texts : [];
    return texts
      .map((line, idx) => normalizeBox(line, idx))
      .filter((line) => line.text.length > 0);
  });
  mutexTail = task.catch(() => {});
  return task;
}
