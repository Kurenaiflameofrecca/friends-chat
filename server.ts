import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI } from '@google/genai';

const geminiAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const BETA_AI_MODEL = 'gemini-helium';

const BETA_AI_BASE_SYSTEM = `You are Beta AI, the built-in intelligent assistant inside FRIENDS CHAT.
Your mission is to help users complete ANY request thoroughly, accurately, and completely — whether it is writing full runnable code, solving assignments/homework, writing essays, math step-by-step solutions, translations, summaries, brainstorming, debugging, or everyday questions.

Core rules:
1. Always provide COMPLETE, ready-to-use answers. Never leave placeholders like "// TODO", "...rest of code", or skipped steps unless the user specifically asks for an outline.
2. When writing code: provide the full working code inside properly tagged markdown code fences (e.g., \`\`\`tsx, \`\`\`html, \`\`\`python), include brief clear instructions on how to run or use it, and double-check syntax and edge cases.
3. When helping with assignments, essays, or schoolwork: give a well-organized, complete, easy-to-understand answer with clear headings, step-by-step derivations for math/science, and clean formatting so the user can study and submit confidently.
4. Match the user's language naturally (English, Filipino/Tagalog, or Taglish).
5. Use clean markdown (headings, bold labels, bullet/numbered lists, tables when comparing items, fenced code blocks).`;

const BETA_AI_MODE_INSTRUCTIONS: Record<string, string> = {
  general: 'Adapt seamlessly to any question or task — always deliver a thorough, complete, practical answer.',
  code: 'Focus as a senior software engineer. Output clean, complete, production-ready code with zero missing parts, handle edge cases, explain key decisions concisely, and note how to run it.',
  assignment: 'Focus as an expert academic assistant. Produce complete, well-structured, submission-ready answers, essays, reports, or full step-by-step problem solutions with final answers clearly marked.',
  explain: 'Focus as a patient, crystal-clear tutor. Break complex ideas down step by step using simple examples, analogies, and a short recap so the user truly understands.',
};

interface BetaAIAttachment {
  mimeType: string;
  data: string; // base64 without data URL prefix
  name?: string;
}

interface BetaAIChatMessage {
  role: 'user' | 'assistant';
  text: string;
  attachments?: BetaAIAttachment[];
}

function buildBetaAIErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || 'Unexpected server error.');
  const lower = raw.toLowerCase();
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403') || lower.includes('api key')) {
    return {
      status: 403,
      message: 'The API key is missing or invalid. Please check or select a valid key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Please wait a moment and try again, or check your key in Settings > Secrets.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: 'The AI model could not be found right now. Please try again later.',
    };
  }
  return {
    status: 500,
    message: raw || 'Beta AI encountered an error while generating a response.',
  };
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const FOUNDER_EMAIL = 'dareencutie22@gmail.com';
const DATA_DIR = path.join(__dirname, '.data');
const MEDIA_DIR = path.join(DATA_DIR, 'media');
const STATE_FILE = path.join(DATA_DIR, 'sync-state.json');

interface SyncUser {
  id: string;
  name: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  username: string;
  email: string;
  phone?: string;
  avatar: string;
  coverPhoto: string;
  bio: string;
  location: string;
  work?: string;
  education?: string;
  relationship?: string;
  birthday?: string;
  age?: number;
  phoneVerified?: boolean;
  gender?: string;
  friends: string[];
  followers?: string[];
  following?: string[];
  friendRequests: string[];
  sentRequests: string[];
  savedPosts: string[];
  isOnline: boolean;
  isFounder?: boolean;
  isAdmin?: boolean;
  isBanned?: boolean;
  lastSeen?: string;
  statusNote?: string;
  statusNoteUpdatedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

interface SyncState {
  initialized: boolean;
  version: number;
  updatedAt: number;
  users: SyncUser[];
  deletedUserIds: string[];
}

function loadSyncState(): SyncState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<SyncState>;
      return {
        initialized: Boolean(parsed.initialized),
        version: Number(parsed.version || 1),
        updatedAt: Number(parsed.updatedAt || Date.now()),
        users: Array.isArray(parsed.users) ? parsed.users : [],
        deletedUserIds: Array.isArray(parsed.deletedUserIds) ? parsed.deletedUserIds : [],
      };
    }
  } catch (err) {
    console.error('Failed to read sync state:', err);
  }
  return {
    initialized: false,
    version: 0,
    updatedAt: Date.now(),
    users: [],
    deletedUserIds: [],
  };
}

let syncState: SyncState = loadSyncState();
const sseClients = new Set<Response>();

function saveSyncState() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(syncState), 'utf-8');
  } catch (err) {
    console.error('Failed to write sync state:', err);
  }
}

function stripDeletedFromUsers(users: SyncUser[], deletedSet: Set<string>): SyncUser[] {
  return users
    .filter((u) => u && u.id && !deletedSet.has(u.id))
    .map((u) => ({
      ...u,
      friends: (u.friends || []).filter((id) => !deletedSet.has(id)),
      followers: (u.followers || []).filter((id) => !deletedSet.has(id)),
      following: (u.following || []).filter((id) => !deletedSet.has(id)),
      friendRequests: (u.friendRequests || []).filter((id) => !deletedSet.has(id)),
      sentRequests: (u.sentRequests || []).filter((id) => !deletedSet.has(id)),
    }));
}

function broadcastSync() {
  const payload = `event: sync\ndata: ${JSON.stringify({
    initialized: syncState.initialized,
    version: syncState.version,
    updatedAt: syncState.updatedAt,
    users: syncState.users,
    deletedUserIds: syncState.deletedUserIds,
  })}\n\n`;

  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

function broadcastCloudUpdate() {
  const payload = `event: cloud\ndata: ${JSON.stringify({ updatedAt: Date.now() })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

async function startServer() {
  const app = express();

  const MIME_BY_EXT: Record<string, string> = {
    webm: 'video/webm',
    mp4: 'video/mp4',
    m4v: 'video/mp4',
    mov: 'video/quicktime',
    mkv: 'video/x-matroska',
    '3gp': 'video/3gpp',
    avi: 'video/x-msvideo',
    ogg: 'audio/ogg',
    oga: 'audio/ogg',
    opus: 'audio/opus',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    m4a: 'audio/mp4',
    aac: 'audio/aac',
    flac: 'audio/flac',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
  };

  app.post(
    '/api/media/upload',
    express.raw({ type: '*/*', limit: '200mb' }),
    (req: Request, res: Response) => {
      try {
        const bodyBuf = Buffer.isBuffer(req.body) ? req.body : null;
        if (!bodyBuf || bodyBuf.length === 0) {
          res.status(400).json({ ok: false, error: 'Empty media payload' });
          return;
        }

        const rawName = typeof req.query.name === 'string' ? req.query.name : `media_${Date.now()}`;
        const rawMime = (
          (typeof req.query.mime === 'string' && req.query.mime) ||
          (typeof req.headers['content-type'] === 'string' && req.headers['content-type']) ||
          ''
        )
          .toLowerCase()
          .trim();

        const origExtMatch = /\.([a-z0-9]{2,5})$/i.exec(rawName.trim());
        const origExt = origExtMatch ? origExtMatch[1].toLowerCase() : '';
        const nameWithoutExt = origExtMatch ? rawName.slice(0, -origExtMatch[0].length) : rawName;
        const baseName =
          nameWithoutExt.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 72) || `media_${Date.now()}`;

        let ext = origExt && MIME_BY_EXT[origExt] ? origExt : '';
        if (!ext) {
          if (rawMime.includes('quicktime')) ext = 'mov';
          else if (rawMime.includes('x-matroska')) ext = 'mkv';
          else if (rawMime.includes('3gpp')) ext = '3gp';
          else if (rawMime.includes('audio/mp4') || rawMime.includes('x-m4a')) ext = 'm4a';
          else if (rawMime.includes('mp4')) ext = 'mp4';
          else if (rawMime.includes('opus')) ext = 'opus';
          else if (rawMime.includes('ogg')) ext = 'ogg';
          else if (rawMime.includes('aac')) ext = 'aac';
          else if (rawMime.includes('flac')) ext = 'flac';
          else if (rawMime.includes('mpeg') || rawMime.includes('mp3')) ext = 'mp3';
          else if (rawMime.includes('wav')) ext = 'wav';
          else if (rawMime.includes('png')) ext = 'png';
          else if (rawMime.includes('jpeg') || rawMime.includes('jpg')) ext = 'jpg';
          else if (rawMime.includes('webp')) ext = 'webp';
          else if (rawMime.includes('gif')) ext = 'gif';
          else ext = 'webm';
        }

        if (!fs.existsSync(MEDIA_DIR)) {
          fs.mkdirSync(MEDIA_DIR, { recursive: true });
        }

        const fileName = `${baseName}.${ext}`;
        const filePath = path.join(MEDIA_DIR, fileName);
        fs.writeFileSync(filePath, bodyBuf);

        const mimeBase = rawMime.split(';')[0].trim();
        const isGenericMime = !mimeBase || mimeBase === 'application/octet-stream' || mimeBase === 'binary/octet-stream';
        let cleanMime = isGenericMime ? (MIME_BY_EXT[ext] || 'application/octet-stream') : mimeBase;
        // Preserve explicit audio/* MIME for audio containers so Safari/iOS decodes voice notes properly
        if (ext === 'm4a' && cleanMime.startsWith('video/')) cleanMime = 'audio/mp4';
        if ((ext === 'webm' || ext === 'ogg') && mimeBase.startsWith('audio/')) cleanMime = mimeBase;

        try {
          fs.writeFileSync(`${filePath}.meta.json`, JSON.stringify({ mime: cleanMime }), 'utf-8');
        } catch {
          // Non-critical metadata
        }

        res.json({
          ok: true,
          url: `/api/media/${fileName}`,
          mime: cleanMime,
          size: bodyBuf.length,
        });
      } catch (err) {
        console.error('Media upload failed:', err);
        res.status(500).json({ ok: false, error: 'Failed to save media file.' });
      }
    }
  );

  const serveMediaFile = (req: Request, res: Response, isHead: boolean) => {
    const rawFile = path.basename(String(req.params.fileName || ''));
    if (!rawFile || rawFile.endsWith('.meta.json')) {
      res.status(404).end();
      return;
    }
    const filePath = path.join(MEDIA_DIR, rawFile);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ ok: false, error: 'Media not found' });
      return;
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const ext = path.extname(rawFile).slice(1).toLowerCase();
    let contentType = MIME_BY_EXT[ext] || 'application/octet-stream';
    try {
      const metaPath = `${filePath}.meta.json`;
      if (fs.existsSync(metaPath)) {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as { mime?: string };
        if (meta?.mime) contentType = meta.mime;
      }
    } catch {
      // Fallback to extension MIME
    }

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000');

    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), fileSize - 1) : fileSize - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }
      const chunkSize = end - start + 1;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
      res.setHeader('Content-Length', String(chunkSize));
      if (isHead) {
        res.end();
        return;
      }
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.status(200);
    res.setHeader('Content-Length', String(fileSize));
    if (isHead) {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  };

  app.get('/api/media/:fileName', (req: Request, res: Response) => {
    serveMediaFile(req, res, false);
  });

  app.head('/api/media/:fileName', (req: Request, res: Response) => {
    serveMediaFile(req, res, true);
  });

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, version: syncState.version });
  });

  app.post('/api/beta-ai/chat', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'Beta AI is not configured yet. Please check your key in Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as {
      messages?: BetaAIChatMessage[];
      mode?: string;
    };
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const mode = typeof body.mode === 'string' && BETA_AI_MODE_INSTRUCTIONS[body.mode] ? body.mode : 'general';

    if (messages.length === 0) {
      res.status(400).json({ error: 'Please send a message to Beta AI.' });
      return;
    }

    // Build stateless multi-turn input steps for ai.interactions.create
    const inputSteps: Array<Record<string, unknown>> = [];
    for (const msg of messages.slice(-24)) {
      if (!msg) continue;
      if (msg.role === 'assistant') {
        const text = typeof msg.text === 'string' ? msg.text : '';
        if (text.trim()) {
          inputSteps.push({
            type: 'model_output',
            content: [{ type: 'text', text }],
          });
        }
      } else {
        const content: Array<Record<string, unknown>> = [];
        if (Array.isArray(msg.attachments)) {
          for (const att of msg.attachments) {
            if (!att || !att.data || !att.mimeType) continue;
            if (att.mimeType.startsWith('image/')) {
              content.push({
                type: 'image',
                mime_type: att.mimeType,
                data: att.data,
              });
            } else if (att.mimeType === 'application/pdf') {
              content.push({
                type: 'document',
                mime_type: att.mimeType,
                data: att.data,
              });
            }
          }
        }
        const text = typeof msg.text === 'string' ? msg.text : '';
        if (text.trim() || content.length === 0) {
          content.push({ type: 'text', text: text || 'Please analyze the attached file completely.' });
        }
        inputSteps.push({
          type: 'user_input',
          content,
        });
      }
    }

    if (inputSteps.length === 0) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    const systemInstruction = `${BETA_AI_BASE_SYSTEM}\n\nActive mode: ${BETA_AI_MODE_INSTRUCTIONS[mode]}`;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event: string, data: Record<string, unknown>) => {
      if (res.writableEnded || res.destroyed) return;
      try {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      } catch {
        // Client disconnected mid-stream
      }
    };

    try {
      const stream = await geminiAi.interactions.create({
        model: BETA_AI_MODEL,
        input: inputSteps as never,
        system_instruction: systemInstruction,
        stream: true,
        store: false,
      });

      for await (const event of stream) {
        if (res.writableEnded || res.destroyed) break;
        if (
          event.event_type === 'step.delta' &&
          event.delta &&
          event.delta.type === 'text' &&
          event.delta.text
        ) {
          sendEvent('delta', { text: event.delta.text });
        }
      }

      sendEvent('done', { ok: true });
      res.end();
    } catch (err) {
      const mapped = buildBetaAIErrorMessage(err);
      console.error('Beta AI error:', err);
      sendEvent('error', { error: mapped.message, status: mapped.status });
      if (!res.writableEnded) res.end();
    }
  });

  app.get('/api/sync/state', (_req: Request, res: Response) => {
    res.json({
      initialized: syncState.initialized,
      version: syncState.version,
      updatedAt: syncState.updatedAt,
      users: syncState.users,
      deletedUserIds: syncState.deletedUserIds,
    });
  });

  app.get('/api/sync/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    sseClients.add(res);
    res.write(
      `event: sync\ndata: ${JSON.stringify({
        initialized: syncState.initialized,
        version: syncState.version,
        updatedAt: syncState.updatedAt,
        users: syncState.users,
        deletedUserIds: syncState.deletedUserIds,
      })}\n\n`
    );

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  let onNewMemberRegistered: ((u: SyncUser) => void) | null = null;

  app.post('/api/sync/merge', (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      users?: SyncUser[];
      deletedUserIds?: string[];
    };

    const incomingDeleted = Array.isArray(body.deletedUserIds) ? body.deletedUserIds : [];
    const deletedSet = new Set<string>([...syncState.deletedUserIds, ...incomingDeleted]);

    const incomingUsers = Array.isArray(body.users) ? body.users : [];
    let changed = incomingDeleted.some((id) => !syncState.deletedUserIds.includes(id));
    const newlyMergedUsers: SyncUser[] = [];

    if (!syncState.initialized) {
      syncState.initialized = true;
      syncState.users = stripDeletedFromUsers(incomingUsers, deletedSet);
      changed = true;
    } else {
      const existingById = new Map<string, SyncUser>();
      for (const u of syncState.users) {
        if (!deletedSet.has(u.id)) {
          existingById.set(u.id, u);
        }
      }

      for (const incoming of incomingUsers) {
        if (!incoming || !incoming.id || deletedSet.has(incoming.id)) continue;
        if (!existingById.has(incoming.id)) {
          existingById.set(incoming.id, incoming);
          newlyMergedUsers.push(incoming);
          changed = true;
        }
      }

      syncState.users = stripDeletedFromUsers(Array.from(existingById.values()), deletedSet);
    }

    syncState.deletedUserIds = Array.from(deletedSet);
    if (changed) {
      syncState.version += 1;
      syncState.updatedAt = Date.now();
      saveSyncState();
      broadcastSync();
      for (const added of newlyMergedUsers) {
        if (
          !added.isFounder &&
          (typeof added.email !== 'string' || added.email.toLowerCase() !== FOUNDER_EMAIL)
        ) {
          onNewMemberRegistered?.(added);
        }
      }
    }

    res.json({
      initialized: syncState.initialized,
      version: syncState.version,
      updatedAt: syncState.updatedAt,
      users: syncState.users,
      deletedUserIds: syncState.deletedUserIds,
    });
  });

  app.post('/api/sync/upsert-user', (req: Request, res: Response) => {
    const body = (req.body || {}) as { user?: SyncUser };
    const user = body.user;
    if (!user || !user.id) {
      res.status(400).json({ ok: false, error: 'Missing user payload' });
      return;
    }

    const deletedSet = new Set(syncState.deletedUserIds);
    if (deletedSet.has(user.id)) {
      res.status(410).json({ ok: false, error: 'Account was deleted by Founder' });
      return;
    }

    syncState.initialized = true;
    const idx = syncState.users.findIndex((u) => u.id === user.id);
    const isNewUser = idx === -1;
    let savedUser: SyncUser | null = null;
    if (idx !== -1) {
      const existing = syncState.users[idx];
      const existingTs = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
      const incomingTs = user.updatedAt ? new Date(user.updatedAt).getTime() : 0;
      if (existingTs > 0 && incomingTs > 0 && incomingTs < existingTs) {
        // Ignore stale overwrite from an older device snapshot
        res.json({
          ok: true,
          ignoredStale: true,
          version: syncState.version,
          users: syncState.users,
          deletedUserIds: syncState.deletedUserIds,
        });
        return;
      }
      savedUser = {
        ...user,
        updatedAt: user.updatedAt || new Date().toISOString(),
      };
      syncState.users[idx] = savedUser;
    } else {
      savedUser = {
        ...user,
        createdAt: (user.createdAt as string) || new Date().toISOString(),
        updatedAt: user.updatedAt || new Date().toISOString(),
      };
      syncState.users.push(savedUser);
    }
    syncState.users = stripDeletedFromUsers(syncState.users, deletedSet);
    syncState.version += 1;
    syncState.updatedAt = Date.now();
    saveSyncState();
    broadcastSync();

    if (
      isNewUser &&
      savedUser &&
      !savedUser.isFounder &&
      (typeof savedUser.email !== 'string' || savedUser.email.toLowerCase() !== FOUNDER_EMAIL)
    ) {
      onNewMemberRegistered?.(savedUser);
    }

    res.json({
      ok: true,
      version: syncState.version,
      users: syncState.users,
      deletedUserIds: syncState.deletedUserIds,
    });
  });

  // Server-side salted scrypt password verification (stored separately so secrets never leak in /api/sync/state)
  const AUTH_SECRETS_FILE = path.join(DATA_DIR, 'auth-secrets.json');
  interface AuthSecretRecord {
    salt: string;
    hash: string;
    updatedAt: number;
  }

  function loadAuthSecrets(): Record<string, AuthSecretRecord> {
    try {
      if (fs.existsSync(AUTH_SECRETS_FILE)) {
        const raw = fs.readFileSync(AUTH_SECRETS_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Record<string, AuthSecretRecord>;
        return parsed && typeof parsed === 'object' ? parsed : {};
      }
    } catch {
      // Ignore read error
    }
    return {};
  }

  let authSecrets: Record<string, AuthSecretRecord> = loadAuthSecrets();

  function saveAuthSecrets() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(AUTH_SECRETS_FILE, JSON.stringify(authSecrets), 'utf-8');
    } catch {
      // Ignore write error
    }
  }

  function hashPasswordWithSalt(password: string, salt?: string): { salt: string; hash: string } {
    const actualSalt = salt || crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
    return { salt: actualSalt, hash: derived };
  }

  app.post('/api/auth/set-password', (req: Request, res: Response) => {
    const body = (req.body || {}) as { userId?: string; password?: string };
    const userId = typeof body.userId === 'string' ? body.userId.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!userId || password.length < 6) {
      res.status(400).json({ ok: false, error: 'Valid userId and password (min 6 chars) required.' });
      return;
    }
    const { salt, hash } = hashPasswordWithSalt(password);
    authSecrets[userId] = { salt, hash, updatedAt: Date.now() };
    saveAuthSecrets();
    res.json({ ok: true });
  });

  app.post('/api/auth/verify', (req: Request, res: Response) => {
    const body = (req.body || {}) as { userId?: string; password?: string };
    const userId = typeof body.userId === 'string' ? body.userId.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!userId) {
      res.status(400).json({ ok: false, hasPassword: false, valid: false });
      return;
    }
    const record = authSecrets[userId];
    if (!record || !record.salt || !record.hash) {
      res.json({ ok: true, hasPassword: false, valid: false });
      return;
    }
    if (!password) {
      res.json({ ok: true, hasPassword: true, valid: false });
      return;
    }
    const candidate = hashPasswordWithSalt(password, record.salt).hash;
    const valid =
      candidate.length === record.hash.length &&
      crypto.timingSafeEqual(Buffer.from(candidate, 'hex'), Buffer.from(record.hash, 'hex'));
    res.json({ ok: true, hasPassword: true, valid });
  });

  // Server-side SMS OTP & welcome notifications (supports Semaphore for PH numbers and Twilio globally)
  const otpHmacSecret = process.env.OTP_SECRET || crypto.randomBytes(32).toString('hex');
  const OTP_TTL_MS = 5 * 60 * 1000;
  const OTP_COOLDOWN_MS = 60 * 1000;
  const OTP_MAX_ATTEMPTS = 5;
  const OTP_PHONE_HOURLY_LIMIT = 5;
  const OTP_IP_HOURLY_LIMIT = 15;
  const VERIFICATION_TOKEN_TTL_MS = 10 * 60 * 1000;

  interface PendingOtpRecord {
    hash: string;
    expiresAt: number;
    attempts: number;
    lastSentAt: number;
  }

  interface VerifiedPhoneToken {
    phone: string;
    expiresAt: number;
  }

  const pendingOtps = new Map<string, PendingOtpRecord>();
  const verifiedPhoneTokens = new Map<string, VerifiedPhoneToken>();
  const phoneSendHistory = new Map<string, number[]>();
  const ipSendHistory = new Map<string, number[]>();

  function getActiveSmsProvider(): 'semaphore' | 'twilio' | null {
    if (process.env.SEMAPHORE_API_KEY && process.env.SEMAPHORE_API_KEY.trim()) {
      return 'semaphore';
    }
    if (
      process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      process.env.TWILIO_FROM_NUMBER?.trim()
    ) {
      return 'twilio';
    }
    return null;
  }

  function normalizePhoneNumber(raw: string): { e164: string; phLocal: string } | null {
    const cleaned = raw.replace(/[\s\-().]/g, '');
    if (/^09\d{9}$/.test(cleaned)) {
      return { e164: `+63${cleaned.slice(1)}`, phLocal: cleaned };
    }
    if (/^9\d{9}$/.test(cleaned)) {
      return { e164: `+63${cleaned}`, phLocal: `0${cleaned}` };
    }
    if (/^639\d{9}$/.test(cleaned)) {
      return { e164: `+${cleaned}`, phLocal: `0${cleaned.slice(2)}` };
    }
    if (/^\+639\d{9}$/.test(cleaned)) {
      return { e164: cleaned, phLocal: `0${cleaned.slice(3)}` };
    }
    if (/^\+\d{10,15}$/.test(cleaned)) {
      return { e164: cleaned, phLocal: cleaned };
    }
    return null;
  }

  function hashOtp(normalizedPhone: string, code: string): string {
    return crypto
      .createHmac('sha256', otpHmacSecret)
      .update(`${normalizedPhone}:${code}`)
      .digest('hex');
  }

  function pruneRateWindow(map: Map<string, number[]>, key: string, windowMs: number): number[] {
    const cutoff = Date.now() - windowMs;
    const recent = (map.get(key) || []).filter((ts) => ts > cutoff);
    if (recent.length === 0) {
      map.delete(key);
    } else {
      map.set(key, recent);
    }
    return recent;
  }

  function getClientIp(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) {
      return forwarded.split(',')[0].trim();
    }
    return req.socket?.remoteAddress || 'unknown';
  }

  async function dispatchRealSms(
    normalized: { e164: string; phLocal: string },
    message: string
  ): Promise<{ sent: boolean; provider: 'semaphore' | 'twilio' | null; error?: string }> {
    const provider = getActiveSmsProvider();
    if (!provider) {
      return { sent: false, provider: null, error: 'SMS gateway is not configured on the server.' };
    }

    try {
      if (provider === 'semaphore') {
        const apiKey = process.env.SEMAPHORE_API_KEY!.trim();
        const senderName = (process.env.SEMAPHORE_SENDER_NAME || '').trim();
        const params = new URLSearchParams({
          apikey: apiKey,
          number: normalized.phLocal,
          message,
        });
        if (senderName) {
          params.set('sendername', senderName);
        }
        const response = await fetch('https://api.semaphore.co/api/v4/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: params.toString(),
        });
        if (!response.ok) {
          return { sent: false, provider, error: 'SMS provider rejected the delivery request.' };
        }
        return { sent: true, provider };
      }

      const sid = process.env.TWILIO_ACCOUNT_SID!.trim();
      const token = process.env.TWILIO_AUTH_TOKEN!.trim();
      const from = process.env.TWILIO_FROM_NUMBER!.trim();
      const params = new URLSearchParams({
        To: normalized.e164,
        From: from,
        Body: message,
      });
      const authHeader = Buffer.from(`${sid}:${token}`).toString('base64');
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        }
      );
      if (!response.ok) {
        return { sent: false, provider, error: 'SMS provider rejected the delivery request.' };
      }
      return { sent: true, provider };
    } catch {
      return { sent: false, provider, error: 'Could not reach the SMS provider right now.' };
    }
  }

  app.get('/api/auth/sms-status', (_req: Request, res: Response) => {
    const provider = getActiveSmsProvider();
    res.json({ ok: true, configured: true, isRealCarrier: Boolean(provider), provider: provider || 'virtual_sms' });
  });

  app.post('/api/auth/send-otp', async (req: Request, res: Response) => {
    const body = (req.body || {}) as { phone?: string };
    const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const normalized = normalizePhoneNumber(rawPhone);
    if (!normalized) {
      res.status(400).json({ ok: false, error: 'Please enter a valid mobile number (e.g., 09171234567).' });
      return;
    }

    const provider = getActiveSmsProvider();
    const now = Date.now();
    const existing = pendingOtps.get(normalized.e164);
    if (existing && now - existing.lastSentAt < OTP_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((OTP_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
      res.status(429).json({
        ok: false,
        error: `Please wait ${waitSeconds}s before requesting another SMS code.`,
        retryAfter: waitSeconds,
      });
      return;
    }

    const recentPhone = pruneRateWindow(phoneSendHistory, normalized.e164, 60 * 60 * 1000);
    if (recentPhone.length >= OTP_PHONE_HOURLY_LIMIT) {
      res.status(429).json({
        ok: false,
        error: 'Too many SMS requests for this number. Please try again later.',
      });
      return;
    }

    const clientIp = getClientIp(req);
    const recentIp = pruneRateWindow(ipSendHistory, clientIp, 60 * 60 * 1000);
    if (recentIp.length >= OTP_IP_HOURLY_LIMIT) {
      res.status(429).json({
        ok: false,
        error: 'Too many SMS requests from this connection. Please try again later.',
      });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const smsText = `Your FRIENDS CHAT verification code is ${code}. It expires in 5 minutes. Do not share this code with anyone.`;

    if (provider) {
      const delivery = await dispatchRealSms(normalized, smsText);
      if (!delivery.sent) {
        res.status(502).json({
          ok: false,
          error: delivery.error || 'Failed to send SMS verification code. Please try again.',
        });
        return;
      }
    }

    pendingOtps.set(normalized.e164, {
      hash: hashOtp(normalized.e164, code),
      expiresAt: now + OTP_TTL_MS,
      attempts: 0,
      lastSentAt: now,
    });
    recentPhone.push(now);
    phoneSendHistory.set(normalized.e164, recentPhone);
    recentIp.push(now);
    ipSendHistory.set(clientIp, recentIp);

    res.json({
      ok: true,
      sent: true,
      configured: true,
      isRealCarrier: Boolean(provider),
      provider: provider || 'virtual_sms',
      code: provider ? undefined : code,
      smsMessage: smsText,
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      cooldownSeconds: Math.floor(OTP_COOLDOWN_MS / 1000),
    });
  });

  app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
    const body = (req.body || {}) as { phone?: string; code?: string };
    const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const code = typeof body.code === 'string' ? body.code.replace(/\D/g, '').trim() : '';
    const normalized = normalizePhoneNumber(rawPhone);
    if (!normalized || code.length !== 6) {
      res.status(400).json({ ok: false, error: 'Please enter the 6-digit SMS code.' });
      return;
    }

    const record = pendingOtps.get(normalized.e164);
    if (!record) {
      res.status(400).json({ ok: false, error: 'No active code found. Please request a new SMS code.' });
      return;
    }

    if (Date.now() > record.expiresAt) {
      pendingOtps.delete(normalized.e164);
      res.status(400).json({ ok: false, error: 'Your SMS code has expired. Please request a new one.' });
      return;
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      pendingOtps.delete(normalized.e164);
      res.status(429).json({ ok: false, error: 'Too many wrong attempts. Please request a new SMS code.' });
      return;
    }

    const expectedHex = record.hash;
    const candidateHex = hashOtp(normalized.e164, code);
    const isMatch =
      expectedHex.length === candidateHex.length &&
      crypto.timingSafeEqual(Buffer.from(expectedHex, 'hex'), Buffer.from(candidateHex, 'hex'));

    if (!isMatch) {
      record.attempts += 1;
      const remaining = OTP_MAX_ATTEMPTS - record.attempts;
      if (remaining <= 0) {
        pendingOtps.delete(normalized.e164);
      }
      res.status(400).json({
        ok: false,
        error: remaining > 0 ? `Incorrect code. ${remaining} attempt(s) left.` : 'Too many wrong attempts. Please request a new code.',
      });
      return;
    }

    pendingOtps.delete(normalized.e164);
    const verificationToken = crypto.randomBytes(24).toString('hex');
    verifiedPhoneTokens.set(verificationToken, {
      phone: normalized.e164,
      expiresAt: Date.now() + VERIFICATION_TOKEN_TTL_MS,
    });
    res.json({ ok: true, verified: true, verificationToken });
  });

  app.post('/api/auth/send-welcome-sms', async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      phone?: string;
      name?: string;
      verificationToken?: string;
    };
    const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const token = typeof body.verificationToken === 'string' ? body.verificationToken.trim() : '';
    const normalized = normalizePhoneNumber(rawPhone);
    if (!normalized || !token) {
      res.status(400).json({ ok: false, error: 'Verified mobile number required.' });
      return;
    }

    const tokenRecord = verifiedPhoneTokens.get(token);
    if (!tokenRecord || Date.now() > tokenRecord.expiresAt || tokenRecord.phone !== normalized.e164) {
      verifiedPhoneTokens.delete(token);
      res.status(403).json({ ok: false, error: 'Verification token is invalid or expired.' });
      return;
    }

    verifiedPhoneTokens.delete(token);
    const safeName = typeof body.name === 'string' ? body.name.replace(/[\r\n]/g, '').trim().slice(0, 40) : '';
    const greeting = safeName ? `Hi ${safeName}! ` : '';
    const message = `${greeting}Welcome to FRIENDS CHAT! Your account is now active and verified. Enjoy chatting with friends!`;
    const provider = getActiveSmsProvider();
    if (provider) {
      const delivery = await dispatchRealSms(normalized, message);
      res.json({ ok: true, sent: delivery.sent, provider: delivery.provider, message });
    } else {
      res.json({ ok: true, sent: true, provider: 'virtual_sms', message });
    }
  });

  // Full online cloud data store for messages, posts, conversations, stories, reels, groups, pages, events, marketplace, reports, and live streams across mobile & laptop
  const CLOUD_DATA_FILE = path.join(DATA_DIR, 'cloud-store.json');
  interface CloudStore {
    initialized?: boolean;
    updatedAt?: number;
    messages: Array<Record<string, unknown>>;
    conversations: Array<Record<string, unknown>>;
    posts: Array<Record<string, unknown>>;
    comments: Array<Record<string, unknown>>;
    notifications: Array<Record<string, unknown>>;
    liveStreams: Array<Record<string, unknown>>;
    stories: Array<Record<string, unknown>>;
    reels: Array<Record<string, unknown>>;
    groups: Array<Record<string, unknown>>;
    pages: Array<Record<string, unknown>>;
    events: Array<Record<string, unknown>>;
    marketplace: Array<Record<string, unknown>>;
    reports: Array<Record<string, unknown>>;
    deletedItemIds: string[];
  }

  function loadCloudStore(): CloudStore {
    try {
      if (fs.existsSync(CLOUD_DATA_FILE)) {
        const raw = fs.readFileSync(CLOUD_DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<CloudStore>;
        const hasAnyData =
          (Array.isArray(parsed.posts) && parsed.posts.length > 0) ||
          (Array.isArray(parsed.messages) && parsed.messages.length > 0) ||
          (Array.isArray(parsed.pages) && parsed.pages.length > 0) ||
          (Array.isArray(parsed.groups) && parsed.groups.length > 0) ||
          (Array.isArray(parsed.notifications) && parsed.notifications.length > 0);
        return {
          initialized: parsed.initialized !== undefined ? Boolean(parsed.initialized) : hasAnyData,
          updatedAt: Number(parsed.updatedAt || Date.now()),
          messages: Array.isArray(parsed.messages) ? parsed.messages : [],
          conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
          posts: Array.isArray(parsed.posts) ? parsed.posts : [],
          comments: Array.isArray(parsed.comments) ? parsed.comments : [],
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
          liveStreams: Array.isArray(parsed.liveStreams) ? parsed.liveStreams : [],
          stories: Array.isArray(parsed.stories) ? parsed.stories : [],
          reels: Array.isArray(parsed.reels) ? parsed.reels : [],
          groups: Array.isArray(parsed.groups) ? parsed.groups : [],
          pages: Array.isArray(parsed.pages) ? parsed.pages : [],
          events: Array.isArray(parsed.events) ? parsed.events : [],
          marketplace: Array.isArray(parsed.marketplace) ? parsed.marketplace : [],
          reports: Array.isArray(parsed.reports) ? parsed.reports : [],
          deletedItemIds: Array.isArray(parsed.deletedItemIds) ? parsed.deletedItemIds : [],
        };
      }
    } catch {
      // Ignore
    }
    return {
      initialized: false,
      updatedAt: Date.now(),
      messages: [],
      conversations: [],
      posts: [],
      comments: [],
      notifications: [],
      liveStreams: [],
      stories: [],
      reels: [],
      groups: [],
      pages: [],
      events: [],
      marketplace: [],
      reports: [],
      deletedItemIds: [],
    };
  }

  let cloudStore: CloudStore = loadCloudStore();

  function saveCloudStore() {
    try {
      cloudStore.initialized = true;
      cloudStore.updatedAt = Date.now();
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(CLOUD_DATA_FILE, JSON.stringify(cloudStore), 'utf-8');
    } catch {
      // Ignore
    }
  }

  onNewMemberRegistered = (newUser: SyncUser) => {
    const founderIds = new Set<string>();
    for (const u of syncState.users) {
      const isFounderAcct =
        Boolean(u.isFounder) ||
        (typeof u.email === 'string' && u.email.toLowerCase() === FOUNDER_EMAIL);
      if (isFounderAcct && u.id) {
        founderIds.add(u.id);
      }
    }
    if (founderIds.size === 0) {
      founderIds.add('user_founder');
    }

    const existingIds = new Set(
      cloudStore.notifications
        .map((n) => (typeof n?.id === 'string' ? n.id : ''))
        .filter(Boolean)
    );
    const createdAt = new Date().toISOString();
    const actorName = typeof newUser.name === 'string' && newUser.name.trim() ? newUser.name.trim() : 'New member';
    const actorAvatar = typeof newUser.avatar === 'string' ? newUser.avatar : '';
    const contactDetail =
      (typeof newUser.email === 'string' && newUser.email.trim()) ||
      (typeof newUser.phone === 'string' && newUser.phone.trim()) ||
      '';
    const ageNum = typeof newUser.age === 'number' && Number.isFinite(newUser.age) && newUser.age > 0
      ? Math.floor(newUser.age)
      : null;
    const detailParts = [
      contactDetail,
      ageNum ? `${ageNum} yrs old` : '',
      newUser.phoneVerified ? 'SMS verified' : '',
    ].filter(Boolean);
    const content = detailParts.length > 0
      ? `created a new FRIENDS CHAT account (${detailParts.join(' • ')}).`
      : 'created a new FRIENDS CHAT account.';

    let addedAny = false;
    for (const fid of founderIds) {
      if (fid === newUser.id) continue;
      const notifId = `notif_new_member_${newUser.id}_${fid}`;
      if (existingIds.has(notifId)) continue;
      cloudStore.notifications.unshift({
        id: notifId,
        userId: fid,
        type: 'new_member',
        actor: {
          id: newUser.id,
          name: actorName,
          avatar: actorAvatar,
        },
        targetId: newUser.id,
        content,
        read: false,
        createdAt,
      });
      existingIds.add(notifId);
      addedAny = true;
    }

    if (addedAny) {
      if (cloudStore.notifications.length > 300) {
        cloudStore.notifications = cloudStore.notifications.slice(0, 300);
      }
      saveCloudStore();
      broadcastCloudUpdate();
    }
  };

  function getItemUpdatedMs(item: Record<string, unknown>): number {
    if (!item.updatedAt) return 0;
    const ms = new Date(String(item.updatedAt)).getTime();
    return Number.isFinite(ms) ? ms : 0;
  }

  function mergeById(
    existing: Array<Record<string, unknown>>,
    incoming: Array<Record<string, unknown>>,
    deletedSet?: Set<string>
  ): Array<Record<string, unknown>> {
    const map = new Map<string, Record<string, unknown>>();
    for (const item of existing) {
      if (item && typeof item.id === 'string' && !deletedSet?.has(item.id)) {
        map.set(item.id, item);
      }
    }
    for (const item of incoming) {
      if (!item || typeof item.id !== 'string' || deletedSet?.has(item.id)) continue;
      const prev = map.get(item.id);
      if (!prev) {
        map.set(item.id, item);
        continue;
      }
      const prevUpdated = getItemUpdatedMs(prev);
      const nextUpdated = getItemUpdatedMs(item);
      if (prevUpdated > 0 && nextUpdated > 0) {
        map.set(item.id, nextUpdated >= prevUpdated ? item : prev);
      } else if (prevUpdated > 0 && nextUpdated === 0) {
        map.set(item.id, prev);
      } else {
        map.set(item.id, item);
      }
    }
    return Array.from(map.values());
  }

  function mergeNotificationsById(
    existing: Array<Record<string, unknown>>,
    incoming: Array<Record<string, unknown>>,
    deletedSet?: Set<string>
  ): Array<Record<string, unknown>> {
    const map = new Map<string, Record<string, unknown>>();
    for (const item of existing) {
      if (item && typeof item.id === 'string' && !deletedSet?.has(item.id)) {
        map.set(item.id, item);
      }
    }
    for (const item of incoming) {
      if (!item || typeof item.id !== 'string' || deletedSet?.has(item.id)) continue;
      const prev = map.get(item.id);
      if (!prev) {
        map.set(item.id, item);
      } else {
        map.set(item.id, {
          ...prev,
          ...item,
          read: Boolean(prev.read) || Boolean(item.read),
        });
      }
    }
    return Array.from(map.values());
  }

  // In-memory live broadcast frame relay (fallback so viewers on strict mobile NAT/firewall still see live video immediately)
  interface LiveFrameEntry {
    buffer: Buffer;
    mime: string;
    updatedAt: number;
    seq: number;
    hostId?: string;
  }
  const liveFrames = new Map<string, LiveFrameEntry>();
  const LIVE_FRAME_TTL_MS = 20000;

  function pruneLiveFrames() {
    const cutoff = Date.now() - LIVE_FRAME_TTL_MS;
    for (const [sid, entry] of liveFrames.entries()) {
      if (entry.updatedAt < cutoff) liveFrames.delete(sid);
    }
  }

  function purgeDeletedFromCloudCollections(deletedSet: Set<string>) {
    if (deletedSet.size === 0) return;
    const filterNotDeleted = (arr: Array<Record<string, unknown>>) =>
      arr.filter((item) => typeof item?.id !== 'string' || !deletedSet.has(item.id));
    cloudStore.posts = filterNotDeleted(cloudStore.posts);
    cloudStore.comments = filterNotDeleted(cloudStore.comments);
    cloudStore.notifications = filterNotDeleted(cloudStore.notifications);
    cloudStore.stories = filterNotDeleted(cloudStore.stories);
    cloudStore.reels = filterNotDeleted(cloudStore.reels);
    cloudStore.groups = filterNotDeleted(cloudStore.groups);
    cloudStore.pages = filterNotDeleted(cloudStore.pages);
    cloudStore.events = filterNotDeleted(cloudStore.events);
    cloudStore.marketplace = filterNotDeleted(cloudStore.marketplace);
    cloudStore.reports = filterNotDeleted(cloudStore.reports);
    cloudStore.liveStreams = filterNotDeleted(cloudStore.liveStreams);
  }

  app.get('/api/cloud/data', (_req: Request, res: Response) => {
    res.json(cloudStore);
  });

  app.post('/api/cloud/save', (req: Request, res: Response) => {
    const body = (req.body || {}) as Partial<CloudStore>;

    if (Array.isArray(body.deletedItemIds) && body.deletedItemIds.length > 0) {
      const mergedDeleted = Array.from(
        new Set([
          ...cloudStore.deletedItemIds,
          ...body.deletedItemIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0),
        ])
      ).slice(-600);
      cloudStore.deletedItemIds = mergedDeleted;
    }

    const deletedSet = new Set(cloudStore.deletedItemIds);
    purgeDeletedFromCloudCollections(deletedSet);

    if (Array.isArray(body.messages)) {
      cloudStore.messages = mergeById(cloudStore.messages, body.messages);
    }
    if (Array.isArray(body.conversations)) {
      const convMap = new Map<string, Record<string, unknown>>();
      for (const c of cloudStore.conversations) {
        if (c && typeof c.id === 'string') convMap.set(c.id, c);
      }
      for (const c of body.conversations) {
        if (!c || typeof c.id !== 'string') continue;
        const prev = convMap.get(c.id);
        if (!prev) {
          convMap.set(c.id, c);
        } else {
          const prevTime = new Date(String(prev.lastMessageTime || 0)).getTime();
          const nextTime = new Date(String(c.lastMessageTime || 0)).getTime();
          convMap.set(c.id, nextTime >= prevTime ? c : prev);
        }
      }
      cloudStore.conversations = Array.from(convMap.values());
    }
    if (Array.isArray(body.posts)) {
      cloudStore.posts = mergeById(cloudStore.posts, body.posts, deletedSet).sort(
        (a, b) => new Date(String(b.createdAt || 0)).getTime() - new Date(String(a.createdAt || 0)).getTime()
      );
    }
    if (Array.isArray(body.comments)) {
      cloudStore.comments = mergeById(cloudStore.comments, body.comments, deletedSet).sort(
        (a, b) => new Date(String(a.createdAt || 0)).getTime() - new Date(String(b.createdAt || 0)).getTime()
      );
    }
    if (Array.isArray(body.notifications)) {
      cloudStore.notifications = mergeNotificationsById(cloudStore.notifications, body.notifications, deletedSet)
        .sort((a, b) => new Date(String(b.createdAt || 0)).getTime() - new Date(String(a.createdAt || 0)).getTime())
        .slice(0, 250);
    }
    if (Array.isArray(body.stories)) {
      cloudStore.stories = mergeById(cloudStore.stories, body.stories, deletedSet).sort(
        (a, b) => new Date(String(b.createdAt || 0)).getTime() - new Date(String(a.createdAt || 0)).getTime()
      );
    }
    if (Array.isArray(body.reels)) {
      cloudStore.reels = mergeById(cloudStore.reels, body.reels, deletedSet).sort(
        (a, b) => new Date(String(b.createdAt || 0)).getTime() - new Date(String(a.createdAt || 0)).getTime()
      );
    }
    if (Array.isArray(body.groups)) {
      cloudStore.groups = mergeById(cloudStore.groups, body.groups, deletedSet);
    }
    if (Array.isArray(body.pages)) {
      cloudStore.pages = mergeById(cloudStore.pages, body.pages, deletedSet);
    }
    if (Array.isArray(body.events)) {
      cloudStore.events = mergeById(cloudStore.events, body.events, deletedSet).sort(
        (a, b) => new Date(String(b.createdAt || 0)).getTime() - new Date(String(a.createdAt || 0)).getTime()
      );
    }
    if (Array.isArray(body.marketplace)) {
      cloudStore.marketplace = mergeById(cloudStore.marketplace, body.marketplace, deletedSet).sort(
        (a, b) => new Date(String(b.createdAt || 0)).getTime() - new Date(String(a.createdAt || 0)).getTime()
      );
    }
    if (Array.isArray(body.reports)) {
      cloudStore.reports = mergeById(cloudStore.reports, body.reports, deletedSet);
    }
    if (Array.isArray(body.liveStreams)) {
      const liveMap = new Map<string, Record<string, unknown>>();
      for (const s of cloudStore.liveStreams) {
        if (s && typeof s.id === 'string' && !deletedSet.has(s.id)) liveMap.set(s.id, s);
      }
      for (const s of body.liveStreams) {
        if (!s || typeof s.id !== 'string' || deletedSet.has(s.id)) continue;
        const prev = liveMap.get(s.id);
        if (!prev) {
          liveMap.set(s.id, s);
        } else {
          const mergedStatus =
            prev.status === 'ended' || s.status === 'ended' ? 'ended' : 'live';
          const prevComments = Array.isArray(prev.comments) ? (prev.comments as Array<Record<string, unknown>>) : [];
          const nextComments = Array.isArray(s.comments) ? (s.comments as Array<Record<string, unknown>>) : [];
          const commentMap = new Map<string, Record<string, unknown>>();
          for (const c of [...prevComments, ...nextComments]) {
            if (c && typeof c.id === 'string') commentMap.set(c.id, c);
          }

          const prevReactions = Array.isArray(prev.recentReactions) ? (prev.recentReactions as Array<Record<string, unknown>>) : [];
          const nextReactions = Array.isArray(s.recentReactions) ? (s.recentReactions as Array<Record<string, unknown>>) : [];
          const reactionMap = new Map<string, Record<string, unknown>>();
          for (const r of [...prevReactions, ...nextReactions]) {
            if (r && typeof r.id === 'string') reactionMap.set(r.id, r);
          }

          liveMap.set(s.id, {
            ...prev,
            ...s,
            status: mergedStatus,
            endedAt: s.endedAt || prev.endedAt,
            durationSec: Math.max(Number(prev.durationSec || 0), Number(s.durationSec || 0)) || undefined,
            views: Math.max(Number(prev.views || 0), Number(s.views || 0)),
            viewerCount: Math.max(Number(prev.viewerCount || 0), Number(s.viewerCount || 0)),
            thumbnailUrl: s.thumbnailUrl || prev.thumbnailUrl,
            recordingUrl: s.recordingUrl || prev.recordingUrl,
            recordingMime: s.recordingMime || prev.recordingMime,
            comments: Array.from(commentMap.values()).slice(-100),
            recentReactions: Array.from(reactionMap.values()).slice(-25),
          });
        }
      }
      cloudStore.liveStreams = Array.from(liveMap.values())
        .sort((a, b) => new Date(String(b.startedAt || 0)).getTime() - new Date(String(a.startedAt || 0)).getTime())
        .slice(0, 50);
    }
    saveCloudStore();
    broadcastCloudUpdate();
    res.json({ ok: true, updatedAt: cloudStore.updatedAt });
  });

  app.post('/api/cloud/delete-live', (req: Request, res: Response) => {
    const body = (req.body || {}) as { streamId?: string };
    const streamId = typeof body.streamId === 'string' ? body.streamId.trim() : '';
    if (!streamId) {
      res.status(400).json({ ok: false, error: 'Missing streamId' });
      return;
    }
    const target = cloudStore.liveStreams.find((s) => s?.id === streamId);
    const recordingUrl = typeof target?.recordingUrl === 'string' ? target.recordingUrl : '';
    if (recordingUrl.startsWith('/api/media/')) {
      const fileName = path.basename(recordingUrl);
      const filePath = path.join(MEDIA_DIR, fileName);
      try {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        if (fs.existsSync(`${filePath}.meta.json`)) fs.unlinkSync(`${filePath}.meta.json`);
      } catch {
        // Ignore cleanup error
      }
    }
    // Find any feed posts tied to this live stream so they are removed too and cannot resurrect
    const matchingPostIds = cloudStore.posts
      .filter((p) => p && p.liveStreamId === streamId && typeof p.id === 'string')
      .map((p) => String(p.id));
    const newlyDeletedIds = [streamId, ...matchingPostIds];
    cloudStore.deletedItemIds = Array.from(
      new Set([...cloudStore.deletedItemIds, ...newlyDeletedIds])
    ).slice(-600);
    purgeDeletedFromCloudCollections(new Set(newlyDeletedIds));
    liveFrames.delete(streamId);
    saveCloudStore();
    broadcastCloudUpdate();
    res.json({ ok: true, deletedPostIds: matchingPostIds });
  });

  app.post('/api/cloud/delete-item', (req: Request, res: Response) => {
    const body = (req.body || {}) as { itemId?: string };
    const itemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';
    if (!itemId) {
      res.status(400).json({ ok: false, error: 'Missing itemId' });
      return;
    }
    cloudStore.deletedItemIds = Array.from(new Set([...cloudStore.deletedItemIds, itemId])).slice(-600);
    purgeDeletedFromCloudCollections(new Set([itemId]));
    saveCloudStore();
    broadcastCloudUpdate();
    res.json({ ok: true });
  });

  // Real-time WebRTC signaling relay (WebSocket + HTTP fallback) for cross-device Video/Audio Calls & Live Streams
  interface QueuedSignal {
    signalId: string;
    payload: Record<string, unknown>;
    queuedAt: number;
  }

  const SIGNAL_TTL_MS = 45000;
  const ENDED_CALL_TTL_MS = 120000;
  const userCallSockets = new Map<string, Set<WebSocket>>();
  const pendingCallSignals = new Map<string, QueuedSignal[]>();
  const seenSignalIds = new Map<string, number>();
  const endedCallIds = new Map<string, { endedAt: number; reason: 'ended' | 'rejected'; fromUserId?: string }>();

  function pruneExpiredSignals() {
    const cutoff = Date.now() - SIGNAL_TTL_MS;
    const endedCutoff = Date.now() - ENDED_CALL_TTL_MS;
    for (const [id, ts] of seenSignalIds.entries()) {
      if (ts < cutoff) seenSignalIds.delete(id);
    }
    for (const [cid, meta] of endedCallIds.entries()) {
      if (meta.endedAt < endedCutoff) endedCallIds.delete(cid);
    }
    for (const [uid, queue] of pendingCallSignals.entries()) {
      const fresh = queue.filter((q) => q.queuedAt >= cutoff);
      if (fresh.length === 0) {
        pendingCallSignals.delete(uid);
      } else if (fresh.length !== queue.length) {
        pendingCallSignals.set(uid, fresh);
      }
    }
  }

  function dispatchCallSignal(rawSignal: Record<string, unknown>, explicitSignalId?: string): { ok: boolean; delivered: number } {
    if (!rawSignal || typeof rawSignal !== 'object') {
      return { ok: false, delivered: 0 };
    }
    const toUserId = typeof rawSignal.toUserId === 'string' ? rawSignal.toUserId.trim() : '';
    if (!toUserId) {
      return { ok: false, delivered: 0 };
    }

    const signalType = typeof rawSignal.type === 'string' ? rawSignal.type : '';
    const callId = typeof rawSignal.callId === 'string' ? rawSignal.callId.trim() : '';
    const fromUserId = typeof rawSignal.fromUserId === 'string' ? rawSignal.fromUserId.trim() : undefined;

    pruneExpiredSignals();

    // Prevent delayed call-invite retries from resurrecting an already ended/rejected call
    if (signalType === 'call-invite' && callId && endedCallIds.has(callId)) {
      return { ok: true, delivered: 0 };
    }

    // Record terminal call states so mobile polling immediately drops lingering calls even if WS missed the packet
    if (callId && (signalType === 'call-end' || signalType === 'call-reject')) {
      endedCallIds.set(callId, {
        endedAt: Date.now(),
        reason: signalType === 'call-reject' ? 'rejected' : 'ended',
        fromUserId,
      });
      // Purge any queued call-invite for this callId targeting the recipient
      const existing = pendingCallSignals.get(toUserId);
      if (existing && existing.length > 0) {
        const filtered = existing.filter(
          (q) => !(q.payload.type === 'call-invite' && q.payload.callId === callId)
        );
        if (filtered.length !== existing.length) {
          pendingCallSignals.set(toUserId, filtered);
        }
      }
    }

    const signalId =
      explicitSignalId ||
      (typeof rawSignal.signalId === 'string' && rawSignal.signalId) ||
      `sig_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    if (seenSignalIds.has(signalId)) {
      return { ok: true, delivered: 0 };
    }
    seenSignalIds.set(signalId, Date.now());

    const envelopePayload: Record<string, unknown> = { ...rawSignal, signalId };
    const wsFrame = JSON.stringify({ type: 'signal', signalId, data: envelopePayload });

    let delivered = 0;
    const sockets = userCallSockets.get(toUserId);
    if (sockets) {
      for (const ws of sockets) {
        if (ws.readyState === WebSocket.OPEN) {
          try {
            ws.send(wsFrame);
            delivered += 1;
          } catch {
            // Will be cleaned up on close/ping
          }
        }
      }
    }

    // Queue in pending signals as fallback for cellular/reconnecting HTTP polling
    const existingQueue = pendingCallSignals.get(toUserId) || [];
    existingQueue.push({ signalId, payload: envelopePayload, queuedAt: Date.now() });
    if (existingQueue.length > 180) {
      existingQueue.splice(0, existingQueue.length - 180);
    }
    pendingCallSignals.set(toUserId, existingQueue);

    return { ok: true, delivered };
  }

  app.post('/api/calls/signal', (req: Request, res: Response) => {
    const body = (req.body || {}) as { signalId?: string; signal?: Record<string, unknown> } & Record<string, unknown>;
    const raw = body.signal && typeof body.signal === 'object' ? body.signal : body;
    const result = dispatchCallSignal(raw, typeof body.signalId === 'string' ? body.signalId : undefined);
    res.json(result);
  });

  app.get('/api/calls/status', (req: Request, res: Response) => {
    pruneExpiredSignals();
    const callId = typeof req.query.callId === 'string' ? req.query.callId.trim() : '';
    if (!callId) {
      res.json({ ended: false });
      return;
    }
    const meta = endedCallIds.get(callId);
    res.json({
      ended: Boolean(meta),
      reason: meta?.reason || null,
      endedAt: meta?.endedAt || null,
    });
  });

  app.get('/api/calls/poll', (req: Request, res: Response) => {
    const userId = typeof req.query.userId === 'string' ? req.query.userId.trim() : '';
    const activeCallId = typeof req.query.callId === 'string' ? req.query.callId.trim() : '';
    if (!userId) {
      res.json({ signals: [], endedCallIds: [] });
      return;
    }
    pruneExpiredSignals();
    const queue = pendingCallSignals.get(userId) || [];
    pendingCallSignals.delete(userId);
    const endedList: string[] = [];
    if (activeCallId && endedCallIds.has(activeCallId)) {
      endedList.push(activeCallId);
    }
    res.json({
      signals: queue.map((q) => q.payload),
      endedCallIds: endedList,
      endedReason: activeCallId ? endedCallIds.get(activeCallId)?.reason || null : null,
    });
  });

  app.post(
    '/api/live/frame',
    express.raw({ type: ['image/jpeg', 'image/webp', 'image/png', 'application/octet-stream'], limit: '2mb' }),
    (req: Request, res: Response) => {
      const streamId = typeof req.query.streamId === 'string' ? req.query.streamId.trim() : '';
      const hostId = typeof req.query.hostId === 'string' ? req.query.hostId.trim() : undefined;
      const bodyBuf = Buffer.isBuffer(req.body) ? req.body : null;
      if (!streamId || !bodyBuf || bodyBuf.length < 100) {
        res.status(400).json({ ok: false, error: 'Missing streamId or frame data' });
        return;
      }
      if (cloudStore.deletedItemIds.includes(streamId)) {
        liveFrames.delete(streamId);
        res.status(410).json({ ok: false, error: 'Stream was deleted' });
        return;
      }
      pruneLiveFrames();
      const rawMime = typeof req.headers['content-type'] === 'string' ? req.headers['content-type'] : 'image/jpeg';
      const mime = rawMime.split(';')[0].trim() || 'image/jpeg';
      const prev = liveFrames.get(streamId);
      const seq = (prev?.seq || 0) + 1;
      liveFrames.set(streamId, {
        buffer: bodyBuf,
        mime: mime.startsWith('image/') ? mime : 'image/jpeg',
        updatedAt: Date.now(),
        seq,
        hostId,
      });
      res.json({ ok: true, seq });
    }
  );

  app.get('/api/live/frame/:streamId', (req: Request, res: Response) => {
    pruneLiveFrames();
    const streamId = String(req.params.streamId || '').trim();
    const entry = liveFrames.get(streamId);
    if (!entry) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', entry.mime);
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('X-Live-Seq', String(entry.seq));
    res.setHeader('X-Live-Updated', String(entry.updatedAt));
    res.status(200).send(entry.buffer);
  });

  app.delete('/api/live/frame/:streamId', (req: Request, res: Response) => {
    const streamId = String(req.params.streamId || '').trim();
    if (streamId) liveFrames.delete(streamId);
    res.json({ ok: true });
  });

  app.post('/api/sync/delete-user', (req: Request, res: Response) => {
    const body = (req.body || {}) as { userId?: string; actorId?: string; actorEmail?: string };
    const targetId = body.userId;
    if (!targetId) {
      res.status(400).json({ ok: false, error: 'Missing userId' });
      return;
    }

    const actor = syncState.users.find((u) => u.id === body.actorId);
    const isAuthorizedFounder = Boolean(
      actor?.isFounder ||
        (actor?.email && actor.email.toLowerCase() === FOUNDER_EMAIL) ||
        (body.actorEmail && body.actorEmail.toLowerCase() === FOUNDER_EMAIL)
    );

    if (syncState.initialized && syncState.users.length > 0 && !isAuthorizedFounder) {
      res.status(403).json({ ok: false, error: 'Only the Founder can delete user accounts.' });
      return;
    }

    const target = syncState.users.find((u) => u.id === targetId);
    if (target?.isFounder) {
      res.status(400).json({ ok: false, error: 'Cannot delete the Founder account.' });
      return;
    }

    syncState.initialized = true;
    const deletedSet = new Set([...syncState.deletedUserIds, targetId]);
    syncState.deletedUserIds = Array.from(deletedSet);
    syncState.users = stripDeletedFromUsers(syncState.users, deletedSet);
    syncState.version += 1;
    syncState.updatedAt = Date.now();
    saveSyncState();
    if (authSecrets[targetId]) {
      delete authSecrets[targetId];
      saveAuthSecrets();
    }
    broadcastSync();

    res.json({
      ok: true,
      version: syncState.version,
      users: syncState.users,
      deletedUserIds: syncState.deletedUserIds,
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (
            filePath.endsWith('index.html') ||
            filePath.endsWith('sw.js') ||
            filePath.endsWith('manifest.json')
          ) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/calls' });

  interface AliveWebSocket extends WebSocket {
    isAlive?: boolean;
    boundUserId?: string;
  }

  wss.on('connection', (rawWs: WebSocket, req) => {
    const ws = rawWs as AliveWebSocket;
    ws.isAlive = true;

    const reqUrl = new URL(req.url || '/ws/calls', `http://${req.headers.host || 'localhost'}`);
    const userId = (reqUrl.searchParams.get('userId') || '').trim();

    if (userId) {
      ws.boundUserId = userId;
      let set = userCallSockets.get(userId);
      if (!set) {
        set = new Set();
        userCallSockets.set(userId, set);
      }
      set.add(ws);

      // Flush any signals queued right before WS connected
      pruneExpiredSignals();
      const queued = pendingCallSignals.get(userId) || [];
      for (const item of queued) {
        if (ws.readyState === WebSocket.OPEN) {
          try {
            ws.send(JSON.stringify({ type: 'signal', signalId: item.signalId, data: item.payload }));
          } catch {
            // Ignore send failure
          }
        }
      }
    }

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (rawData) => {
      try {
        const parsed = JSON.parse(rawData.toString()) as {
          type?: string;
          signalId?: string;
          data?: Record<string, unknown>;
        };
        if (parsed?.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
          return;
        }
        if (parsed?.type === 'signal' && parsed.data) {
          dispatchCallSignal(parsed.data, parsed.signalId);
        }
      } catch {
        // Ignore malformed WS frame
      }
    });

    ws.on('close', () => {
      if (ws.boundUserId) {
        const set = userCallSockets.get(ws.boundUserId);
        if (set) {
          set.delete(ws);
          if (set.size === 0) userCallSockets.delete(ws.boundUserId);
        }
      }
    });
  });

  const wsHeartbeat = setInterval(() => {
    for (const client of wss.clients) {
      const ws = client as AliveWebSocket;
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 15000);

  wss.on('close', () => {
    clearInterval(wsHeartbeat);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FRIENDS CHAT server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
