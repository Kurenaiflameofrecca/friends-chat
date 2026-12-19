import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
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

async function startServer() {
  const app = express();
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

  app.post('/api/sync/merge', (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      users?: SyncUser[];
      deletedUserIds?: string[];
    };

    const incomingDeleted = Array.isArray(body.deletedUserIds) ? body.deletedUserIds : [];
    const deletedSet = new Set<string>([...syncState.deletedUserIds, ...incomingDeleted]);

    const incomingUsers = Array.isArray(body.users) ? body.users : [];
    let changed = incomingDeleted.some((id) => !syncState.deletedUserIds.includes(id));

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
    if (idx !== -1) {
      syncState.users[idx] = user;
    } else {
      syncState.users.push(user);
    }
    syncState.users = stripDeletedFromUsers(syncState.users, deletedSet);
    syncState.version += 1;
    syncState.updatedAt = Date.now();
    saveSyncState();
    broadcastSync();

    res.json({
      ok: true,
      version: syncState.version,
      users: syncState.users,
      deletedUserIds: syncState.deletedUserIds,
    });
  });

  // Full online cloud data store for messages, posts, conversations, and live streams across mobile & laptop
  const CLOUD_DATA_FILE = path.join(DATA_DIR, 'cloud-store.json');
  interface CloudStore {
    messages: Array<Record<string, unknown>>;
    conversations: Array<Record<string, unknown>>;
    posts: Array<Record<string, unknown>>;
    comments: Array<Record<string, unknown>>;
    notifications: Array<Record<string, unknown>>;
    liveStreams: Array<Record<string, unknown>>;
  }

  function loadCloudStore(): CloudStore {
    try {
      if (fs.existsSync(CLOUD_DATA_FILE)) {
        const raw = fs.readFileSync(CLOUD_DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<CloudStore>;
        return {
          messages: Array.isArray(parsed.messages) ? parsed.messages : [],
          conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
          posts: Array.isArray(parsed.posts) ? parsed.posts : [],
          comments: Array.isArray(parsed.comments) ? parsed.comments : [],
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
          liveStreams: Array.isArray(parsed.liveStreams) ? parsed.liveStreams : [],
        };
      }
    } catch {
      // Ignore
    }
    return { messages: [], conversations: [], posts: [], comments: [], notifications: [], liveStreams: [] };
  }

  let cloudStore: CloudStore = loadCloudStore();

  function saveCloudStore() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(CLOUD_DATA_FILE, JSON.stringify(cloudStore), 'utf-8');
    } catch {
      // Ignore
    }
  }

  function mergeById(
    existing: Array<Record<string, unknown>>,
    incoming: Array<Record<string, unknown>>
  ): Array<Record<string, unknown>> {
    const map = new Map<string, Record<string, unknown>>();
    for (const item of existing) {
      if (item && typeof item.id === 'string') map.set(item.id, item);
    }
    for (const item of incoming) {
      if (item && typeof item.id === 'string') map.set(item.id, item);
    }
    return Array.from(map.values());
  }

  app.get('/api/cloud/data', (_req: Request, res: Response) => {
    res.json(cloudStore);
  });

  app.post('/api/cloud/save', (req: Request, res: Response) => {
    const body = (req.body || {}) as Partial<CloudStore>;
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
    if (Array.isArray(body.posts)) cloudStore.posts = body.posts;
    if (Array.isArray(body.comments)) cloudStore.comments = body.comments;
    if (Array.isArray(body.notifications)) cloudStore.notifications = body.notifications;
    if (Array.isArray(body.liveStreams)) cloudStore.liveStreams = body.liveStreams;
    saveCloudStore();
    res.json({ ok: true });
  });

  // Real-time WebRTC signaling relay (WebSocket + HTTP fallback) for cross-device Video/Audio Calls & Live Streams
  interface QueuedSignal {
    signalId: string;
    payload: Record<string, unknown>;
    queuedAt: number;
  }

  const SIGNAL_TTL_MS = 45000;
  const userCallSockets = new Map<string, Set<WebSocket>>();
  const pendingCallSignals = new Map<string, QueuedSignal[]>();
  const seenSignalIds = new Map<string, number>();

  function pruneExpiredSignals() {
    const cutoff = Date.now() - SIGNAL_TTL_MS;
    for (const [id, ts] of seenSignalIds.entries()) {
      if (ts < cutoff) seenSignalIds.delete(id);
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

    const signalId =
      explicitSignalId ||
      (typeof rawSignal.signalId === 'string' && rawSignal.signalId) ||
      `sig_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    if (seenSignalIds.has(signalId)) {
      return { ok: true, delivered: 0 };
    }
    seenSignalIds.set(signalId, Date.now());
    pruneExpiredSignals();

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
    if (existingQueue.length > 120) {
      existingQueue.splice(0, existingQueue.length - 120);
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

  app.get('/api/calls/poll', (req: Request, res: Response) => {
    const userId = typeof req.query.userId === 'string' ? req.query.userId.trim() : '';
    if (!userId) {
      res.json({ signals: [] });
      return;
    }
    pruneExpiredSignals();
    const queue = pendingCallSignals.get(userId) || [];
    pendingCallSignals.delete(userId);
    res.json({ signals: queue.map((q) => q.payload) });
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
  }, 25000);

  wss.on('close', () => {
    clearInterval(wsHeartbeat);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FRIENDS CHAT server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
