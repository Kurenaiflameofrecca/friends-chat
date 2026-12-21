const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  // Public TURN relay fallbacks so cross-network (Wi-Fi <-> 4G/5G cellular) video calls connect reliably
  {
    urls: [
      'turn:openrelay.metered.ca:80',
      'turn:openrelay.metered.ca:443',
      'turn:openrelay.metered.ca:443?transport=tcp',
    ],
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
];

const envTurnUrl = typeof import.meta !== 'undefined' ? (import.meta.env?.VITE_TURN_URL as string | undefined) : undefined;
const envTurnUser = typeof import.meta !== 'undefined' ? (import.meta.env?.VITE_TURN_USERNAME as string | undefined) : undefined;
const envTurnPass = typeof import.meta !== 'undefined' ? (import.meta.env?.VITE_TURN_CREDENTIAL as string | undefined) : undefined;

export const RTC_CONFIG: RTCConfiguration = {
  iceServers: envTurnUrl
    ? [
        ...DEFAULT_ICE_SERVERS,
        {
          urls: envTurnUrl,
          ...(envTurnUser ? { username: envTurnUser } : {}),
          ...(envTurnPass ? { credential: envTurnPass } : {}),
        },
      ]
    : DEFAULT_ICE_SERVERS,
  iceCandidatePoolSize: 6,
  bundlePolicy: 'max-bundle',
  rtcpMuxPolicy: 'require',
  iceTransportPolicy: 'all',
};

export interface RTCSignalBase {
  type: string;
  signalId?: string;
  toUserId: string;
  sentAt: number;
  [key: string]: unknown;
}

type SignalListener = (msg: RTCSignalBase) => void;

const CHANNEL_NAME = 'fc_webrtc_calls_v1';
const STORAGE_SIGNAL_KEY = 'fc_call_signal_v1';

class RTCSignalingClient {
  private userId = '';
  private ws: WebSocket | null = null;
  private bc: BroadcastChannel | null = null;
  private listeners = new Set<SignalListener>();
  private seenIds = new Set<string>();
  private reconnectTimer: number | null = null;
  private pollTimer: number | null = null;
  private pingTimer: number | null = null;
  private storageHandler: ((e: StorageEvent) => void) | null = null;
  private visibilityHandler: (() => void) | null = null;
  private reconnectAttempts = 0;
  private lastWsActivityAt = 0;
  private highPriorityMode = false;
  private activeCallMode = false;
  private activeLiveMode = false;
  private activeCallId: string | null = null;

  public setActiveCallId(callId: string | null) {
    this.activeCallId = callId;
  }

  private syncHighPriority(active: boolean) {
    this.highPriorityMode = this.activeCallMode || this.activeLiveMode;
    if (active && this.userId) {
      void this.pollOnce();
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        this.connectWebSocket();
      }
    }
  }

  public setActiveCallMode(active: boolean) {
    this.activeCallMode = active;
    this.syncHighPriority(active);
  }

  public setActiveLiveMode(active: boolean) {
    this.activeLiveMode = active;
    this.syncHighPriority(active);
  }

  public start(userId: string) {
    if (!userId) {
      this.stop();
      return;
    }
    if (this.userId === userId && (this.ws || this.pollTimer !== null)) {
      return;
    }
    this.stop();
    this.userId = userId;
    this.reconnectAttempts = 0;
    this.lastWsActivityAt = 0;

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.bc = new BroadcastChannel(CHANNEL_NAME);
        this.bc.onmessage = (event) => {
          this.dispatchIncoming(event.data as RTCSignalBase);
        };
      } catch {
        this.bc = null;
      }
    }

    this.storageHandler = (e: StorageEvent) => {
      if (e.key !== STORAGE_SIGNAL_KEY || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as RTCSignalBase;
        this.dispatchIncoming(parsed);
      } catch {
        // Ignore malformed signal
      }
    };
    window.addEventListener('storage', this.storageHandler);

    this.visibilityHandler = () => {
      if (document.visibilityState === 'visible' && this.userId) {
        void this.pollOnce();
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
          this.connectWebSocket();
        }
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
    window.addEventListener('focus', this.visibilityHandler);

    this.connectWebSocket();
    void this.pollOnce();

    // Poll reliably during active calls or whenever WS hasn't confirmed activity recently
    this.pollTimer = window.setInterval(() => {
      const wsHealthy =
        this.ws &&
        this.ws.readyState === WebSocket.OPEN &&
        Date.now() - this.lastWsActivityAt < 18000;
      if (this.highPriorityMode || !wsHealthy) {
        void this.pollOnce();
      }
    }, 1100);
  }

  public stop() {
    this.userId = '';
    this.highPriorityMode = false;
    this.activeCallMode = false;
    this.activeLiveMode = false;
    this.activeCallId = null;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
    if (this.bc) {
      try {
        this.bc.close();
      } catch {
        // Ignore close errors
      }
      this.bc = null;
    }
    if (this.storageHandler) {
      window.removeEventListener('storage', this.storageHandler);
      this.storageHandler = null;
    }
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      window.removeEventListener('focus', this.visibilityHandler);
      this.visibilityHandler = null;
    }
  }

  public subscribe(listener: SignalListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public send(msg: RTCSignalBase, options?: { keepalive?: boolean }) {
    const signalId =
      msg.signalId || `sig_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const enriched: RTCSignalBase = { ...msg, signalId };

    // 1. Same-browser fast path
    try {
      this.bc?.postMessage(enriched);
    } catch {
      // Ignore BroadcastChannel errors
    }
    try {
      localStorage.setItem(STORAGE_SIGNAL_KEY, JSON.stringify({ ...enriched, nonce: Math.random() }));
    } catch {
      // Ignore quota errors
    }

    // 2. Real-time WebSocket path
    let sentViaWs = false;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify({ type: 'signal', signalId, data: enriched }));
        sentViaWs = true;
      } catch {
        sentViaWs = false;
      }
    }

    // 3. HTTP fallback for ALL call & live signaling (including live-ice!) so half-open mobile sockets never drop ICE/SDP/invites/end
    const isReliableSignal =
      enriched.type.startsWith('call-') || enriched.type.startsWith('live-');

    if (!sentViaWs || isReliableSignal) {
      const useKeepalive = Boolean(
        options?.keepalive || enriched.type === 'call-end' || enriched.type === 'call-reject'
      );
      void fetch('/api/calls/signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ signalId, signal: enriched }),
        keepalive: useKeepalive,
      }).catch(() => {});
    }
  }

  private connectWebSocket() {
    if (!this.userId || typeof WebSocket === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const activeUserId = this.userId;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/calls?userId=${encodeURIComponent(activeUserId)}`;

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        if (this.userId !== activeUserId) {
          ws.close();
          return;
        }
        this.reconnectAttempts = 0;
        this.lastWsActivityAt = Date.now();
        if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
        this.pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            try {
              ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
            } catch {
              // Ignore ping failure
            }
          }
        }, 12000);
        void this.pollOnce();
      };

      ws.onmessage = (event) => {
        this.lastWsActivityAt = Date.now();
        try {
          const parsed = JSON.parse(String(event.data)) as {
            type?: string;
            signalId?: string;
            data?: RTCSignalBase;
          };
          if (parsed?.type === 'signal' && parsed.data) {
            const payload = parsed.signalId && !parsed.data.signalId
              ? { ...parsed.data, signalId: parsed.signalId }
              : parsed.data;
            this.dispatchIncoming(payload);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (this.pingTimer !== null) {
          window.clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        if (this.ws === ws) this.ws = null;
        if (this.userId === activeUserId) {
          const delay = Math.min(8000, 800 * Math.pow(1.5, Math.min(this.reconnectAttempts, 5)));
          this.reconnectAttempts += 1;
          this.reconnectTimer = window.setTimeout(() => {
            this.connectWebSocket();
          }, delay);
        }
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    } catch {
      // Fall back to HTTP polling
    }
  }

  private async pollOnce() {
    if (!this.userId) return;
    const uid = this.userId;
    const trackedCallId = this.activeCallId;
    try {
      const callQuery = trackedCallId ? `&callId=${encodeURIComponent(trackedCallId)}` : '';
      const res = await fetch(`/api/calls/poll?userId=${encodeURIComponent(uid)}${callQuery}&_=${Date.now()}`);
      if (!res.ok) return;
      const body = (await res.json()) as {
        signals?: RTCSignalBase[];
        endedCallIds?: string[];
        endedReason?: 'ended' | 'rejected' | null;
      };
      if (Array.isArray(body.signals)) {
        for (const sig of body.signals) {
          this.dispatchIncoming(sig);
        }
      }
      if (
        trackedCallId &&
        Array.isArray(body.endedCallIds) &&
        body.endedCallIds.includes(trackedCallId) &&
        this.activeCallId === trackedCallId
      ) {
        this.dispatchIncoming({
          type: body.endedReason === 'rejected' ? 'call-reject' : 'call-end',
          signalId: `srv_ended_${trackedCallId}`,
          callId: trackedCallId,
          fromUserId: '',
          toUserId: uid,
          sentAt: Date.now(),
        });
      }
    } catch {
      // Ignore network poll blip
    }
  }

  private dispatchIncoming(msg: RTCSignalBase) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.toUserId !== this.userId) return;
    if (msg.signalId) {
      if (this.seenIds.has(msg.signalId)) return;
      this.seenIds.add(msg.signalId);
      if (this.seenIds.size > 600) {
        const first = this.seenIds.values().next().value;
        if (first) this.seenIds.delete(first);
      }
    }
    for (const listener of this.listeners) {
      try {
        listener(msg);
      } catch (err) {
        console.error('RTC signal listener error:', err);
      }
    }
  }
}

export const rtcSignaling = new RTCSignalingClient();
