import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';
import {
  AI_MAX_BODY_BYTES,
  AI_TIMEOUT_MS,
  aiAssistantRequestSchema,
  buildAssistantPrompt,
  FLASHCARD_RESPONSE_FORMAT,
  mapAssistantError,
  withTimeout,
} from '../../src/shared/aiAssistant.js';

type VercelRequest = IncomingMessage & { body?: unknown };
type VercelResponse = ServerResponse;

function sendJson(res: VercelResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.end(JSON.stringify(body));
}

async function readJsonBody(req: VercelRequest): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > AI_MAX_BODY_BYTES) throw new Error('PAYLOAD_TOO_LARGE');
      return JSON.parse(req.body);
    }
    const serialized = JSON.stringify(req.body);
    if (serialized && Buffer.byteLength(serialized, 'utf8') > AI_MAX_BODY_BYTES) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    return req.body;
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > AI_MAX_BODY_BYTES) throw new Error('PAYLOAD_TOO_LARGE');
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return {};
  return JSON.parse(raw);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
      sendJson(res, 413, { error: 'Request payload is too large.' });
      return;
    }
    sendJson(res, 400, { error: 'Invalid JSON payload.' });
    return;
  }

  const parsed = aiAssistantRequestSchema.safeParse(body);
  if (!parsed.success) {
    sendJson(res, 400, { error: parsed.error.issues[0]?.message ?? 'Invalid request payload.' });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    sendJson(res, 503, { error: 'The built-in AI service is not configured yet. Please set GEMINI_API_KEY in Vercel Environment Variables.' });
    return;
  }

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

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
      sendJson(res, 502, { error: 'No response was returned by the assistant.' });
      return;
    }

    sendJson(res, 200, { answer: text });
  } catch (err: unknown) {
    const mapped = mapAssistantError(err);
    sendJson(res, mapped.status, { error: mapped.error });
  }
}
