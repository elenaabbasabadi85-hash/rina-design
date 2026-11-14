import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { ServerResponse } from 'node:http';
import { fileURLToPath, URL } from 'node:url';
import analyzeText from './api/analyze-text';
import { classPhotos, isClassMode } from './scripts/classPhotos';

/**
 * `npm run dev` and `npm run preview` have no Vercel functions, so this serves
 * POST /api/analyze-text with the very same handler. Without ANTHROPIC_API_KEY in the local
 * environment it answers { ok: false, reason: 'not_configured' } — exactly like Vercel without the key.
 */
function localApi(): Plugin {
  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    if (req.url?.split('?')[0] !== '/api/analyze-text') return next();
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size <= 64_000) chunks.push(c);
    });
    req.on('end', () => {
      let body: unknown;
      try {
        body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        body = undefined;
      }
      // the two members of VercelResponse the handler uses
      const out = res as ServerResponse & { status(code: number): typeof out; json(value: unknown): typeof out };
      out.status = (code) => {
        res.statusCode = code;
        return out;
      };
      out.json = (value) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify(value));
        return out;
      };
      void analyzeText(Object.assign(req, { body }) as never, out as never).catch(() => {
        res.statusCode = 500;
        res.end();
      });
    });
  };
  return {
    name: 'rina-local-api',
    configureServer: (server) => void server.middlewares.use(middleware),
    configurePreviewServer: (server) => void server.middlewares.use(middleware),
  };
}

// Class mode (npm run class, or VITE_LOCAL_PHOTOS=1 in .env.local): internet photos, LOCAL ONLY,
// built into dist-class/. Every other build — and every Vercel build — stays procedural.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), localApi(), classPhotos(isClassMode(mode, { ...process.env, ...loadEnv(mode, process.cwd(), 'VITE_') }))],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
  },
}));
