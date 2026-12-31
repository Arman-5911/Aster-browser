import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { LruCache } from './src/shared/cache.js';
import {
  AI_TIMEOUT_MS,
  aiAssistantRequestSchema,
  buildAssistantPrompt,
  FLASHCARD_RESPONSE_FORMAT,
  mapAssistantError,
  withTimeout,
} from './src/shared/aiAssistant.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProduction = process.env.NODE_ENV === 'production';
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const rateBuckets = new LruCache<string, { count: number; resetAt: number }>(500, RATE_LIMIT_WINDOW_MS);

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || now >= existing.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS }, RATE_LIMIT_WINDOW_MS);
    return true;
  }
  if (existing.count >= RATE_LIMIT_MAX) return false;
  existing.count += 1;
  rateBuckets.set(key, existing, Math.max(1000, existing.resetAt - now));
  return true;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '1mb' }));
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err) {
      const errType = (err as { type?: string }).type;
      if (errType === 'entity.parse.failed') {
        res.status(400).json({ error: 'Invalid JSON payload.' });
        return;
      }
      if (errType === 'entity.too.large') {
        res.status(413).json({ error: 'Request payload is too large.' });
        return;
      }
    }
    next(err);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/ai/generate', async (req: Request, res: Response) => {
    const clientKey = req.ip || 'unknown';
    if (!checkRateLimit(clientKey)) {
      res.status(429).json({ error: 'Too many assistant requests. Please wait a minute and try again.' });
      return;
    }

    const parsed = aiAssistantRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid request payload.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'The built-in AI service is not configured yet. Please check Settings > Secrets.' });
      return;
    }

    const { systemInstruction, userInput } = buildAssistantPrompt(parsed.data);

    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: 'gemini-helium',
          input: userInput,
          system_instruction: systemInstruction,
          store: false,
          ...(parsed.data.action === 'flashcards' ? { response_format: FLASHCARD_RESPONSE_FORMAT } : {}),
        }),
        AI_TIMEOUT_MS,
      );

      const text = interaction.output_text?.trim();
      if (!text) {
        res.status(502).json({ error: 'No response was returned by the assistant.' });
        return;
      }

      res.json({ answer: text });
    } catch (err: unknown) {
      const mapped = mapAssistantError(err);
      res.status(mapped.status).json({ error: mapped.error });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, host: HOST, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist/renderer');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Aster server running at http://${HOST}:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start Aster server:', err);
  process.exit(1);
});
