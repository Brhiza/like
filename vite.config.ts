import { cpSync, createReadStream, existsSync, statSync } from 'node:fs';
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
};

function syncRootDataAndImages(): Plugin {
  const mountDirs = [
    { prefix: '/data/', dir: path.resolve(__dirname, 'data') },
    { prefix: '/images/', dir: path.resolve(__dirname, 'images') },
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
      }
      createReadStream(target).pipe(res);
    });
  };

  return {
    name: 'sync-root-data-and-images',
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
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), syncRootDataAndImages()],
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
