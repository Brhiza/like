import { cpSync, createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const MIME_MAP: Record<string, string> = {
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.onnx': 'application/octet-stream',
  '.txt': 'text/plain; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};

const OCR_MODEL_FILES = [
  'ch_PP-OCRv4_det_infer.onnx',
  'ch_PP-OCRv4_rec_infer.onnx',
  'ppocr_keys_v1.txt',
];

const OCR_ORT_FILES = [
  'ort-wasm-simd-threaded.wasm',
  'ort-wasm-simd-threaded.mjs',
];

const MAX_STATIC_BYTES = 24 * 1024 * 1024; // 留出余量，严守 Cloudflare Pages 25 MiB 单文件上限

function syncStaticAssets(): Plugin {
  const ocrModelsDir = path.resolve(__dirname, 'node_modules/@gutenye/ocr-models/assets');
  const ocrOrtDir = path.resolve(__dirname, 'node_modules/onnxruntime-web/dist');

  const mountDirs = [
    { prefix: '/data/', dir: path.resolve(__dirname, 'data') },
    { prefix: '/images/', dir: path.resolve(__dirname, 'images') },
    { prefix: '/ocr/models/', dir: ocrModelsDir },
    { prefix: '/ocr/ort/', dir: ocrOrtDir },
  ];

  const attachStaticMiddleware = (
    middlewares: import('vite').Connect.Server,
  ) => {
    middlewares.use((req, res, next) => {
      const rawUrl = (req.url || '').split('?')[0];
      const matched = mountDirs.find((entry) => rawUrl.startsWith(entry.prefix));
      if (!matched) {
        next();
        return;
      }
      const relative = decodeURIComponent(rawUrl.slice(matched.prefix.length));
      const target = path.resolve(matched.dir, relative);
      if (!target.startsWith(matched.dir + path.sep) || !existsSync(target)) {
        next();
        return;
      }
      const st = statSync(target);
      if (!st.isFile()) {
        next();
        return;
      }
      const ext = path.extname(target).toLowerCase();
      res.setHeader('Content-Type', MIME_MAP[ext] || 'application/octet-stream');
      if (matched.prefix === '/data/') {
        res.setHeader('Cache-Control', 'no-cache');
      } else if (matched.prefix.startsWith('/ocr/')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
      createReadStream(target).pipe(res);
    });
  };

  return {
    name: 'sync-static-and-ocr-assets',
    configureServer(server) {
      attachStaticMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachStaticMiddleware(server.middlewares);
    },
    closeBundle() {
      const outDir = path.resolve(__dirname, 'dist');
      for (const name of ['data', 'images']) {
        const src = path.resolve(__dirname, name);
        if (existsSync(src)) {
          cpSync(src, path.join(outDir, name), { recursive: true });
        }
      }

      const copyAllowList = (srcDir: string, dstSubdir: string, files: string[]) => {
        const dstDir = path.join(outDir, dstSubdir);
        mkdirSync(dstDir, { recursive: true });
        for (const filename of files) {
          const src = path.join(srcDir, filename);
          if (!existsSync(src)) {
            throw new Error(`缺少端侧 OCR 运行文件: ${src}`);
          }
          const size = statSync(src).size;
          if (size > MAX_STATIC_BYTES) {
            throw new Error(`OCR 静态文件过大 (${size} bytes > ${MAX_STATIC_BYTES}): ${filename}`);
          }
          cpSync(src, path.join(dstDir, filename));
        }
      };

      copyAllowList(ocrModelsDir, 'ocr/models', OCR_MODEL_FILES);
      copyAllowList(ocrOrtDir, 'ocr/ort', OCR_ORT_FILES);
    },
  };
}

function readPkgVersion(pkgName: string): string {
  const pkgPath = path.resolve(__dirname, 'node_modules', pkgName, 'package.json');
  const raw = JSON.parse(readFileSync(pkgPath, 'utf8')) as { version?: string };
  if (!raw.version) throw new Error(`无法读取依赖版本号: ${pkgName}`);
  return raw.version;
}

export default defineConfig({
  plugins: [react(), tailwindcss(), syncStaticAssets()],
  define: {
    __OCR_MODELS_VERSION__: JSON.stringify(readPkgVersion('@gutenye/ocr-models')),
    __ORT_WEB_VERSION__: JSON.stringify(readPkgVersion('onnxruntime-web')),
  },
  resolve: {
    alias: [
      {
        find: /^onnxruntime-web$/,
        replacement: path.resolve(__dirname, 'node_modules/onnxruntime-web/dist/ort.wasm.min.mjs'),
      },
      {
        find: '@gutenye/ocr-common/splitIntoLineImages',
        replacement: path.resolve(__dirname, 'src/admin/ocr/splitIntoLineImages.ts'),
      },
    ],
  },
  optimizeDeps: {
    exclude: ['onnxruntime-web', '@gutenye/ocr-browser'],
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        admin: path.resolve(__dirname, 'admin.html'),
      },
    },
  },
});
