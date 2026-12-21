import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Sparkles,
  Send,
  Square,
  Plus,
  Trash2,
  Copy,
  Check,
  Paperclip,
  X,
  Code2,
  BookOpen,
  Lightbulb,
  MessageSquare,
  PanelLeft,
  Share2,
  AlertCircle,
  RotateCcw,
  FileText,
  Image as ImageIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from '../components/Avatar';
import { MarkdownRenderer } from '../components/MarkdownRenderer';

type AIMode = 'general' | 'code' | 'assignment' | 'explain';

interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'pdf' | 'text';
  data?: string; // base64 for image/pdf (no data URL prefix)
  previewUrl?: string; // data URL for thumbnail (not persisted in localStorage if large)
  textContent?: string; // inline text for code/text files
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  attachments?: Array<{
    name: string;
    mimeType: string;
    kind: 'image' | 'pdf' | 'text';
  }>;
  createdAt: string;
  error?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  mode: AIMode;
  messages: ChatMessage[];
  updatedAt: string;
}

const MODE_OPTIONS: { id: AIMode; label: string; icon: React.ReactNode; desc: string }[] = [
  { id: 'general', label: 'All-Around', icon: <Sparkles size={13} />, desc: 'Anything you ask' },
  { id: 'code', label: 'Code Builder', icon: <Code2 size={13} />, desc: 'Full runnable code' },
  { id: 'assignment', label: 'Assignment', icon: <BookOpen size={13} />, desc: 'Complete schoolwork' },
  { id: 'explain', label: 'Tutor', icon: <Lightbulb size={13} />, desc: 'Step-by-step help' },
];

const STARTER_PROMPTS: {
  title: string;
  subtitle: string;
  mode: AIMode;
  prompt: string;
  icon: React.ReactNode;
}[] = [
  {
    title: 'Build a complete website',
    subtitle: 'Full HTML, CSS & JS ready to run',
    mode: 'code',
    prompt: 'Gumawa ng kumpletong responsive portfolio website gamit ang isang HTML file na may modern dark/light toggle, projects section, at contact form.',
    icon: <Code2 size={18} className="text-indigo-500" />,
  },
  {
    title: 'Complete an essay or assignment',
    subtitle: 'Structured, clear, ready to review',
    mode: 'assignment',
    prompt: 'Write a complete, well-structured 5-paragraph essay about the impact of social media on modern students, including a title, thesis statement, and conclusion.',
    icon: <BookOpen size={18} className="text-emerald-500" />,
  },
  {
    title: 'Solve math step by step',
    subtitle: 'Clear derivation and final answer',
    mode: 'assignment',
    prompt: 'Solve step by step: A train travels 180 km in 2.5 hours, then slows down by 12 km/h for the next 2 hours. What is the total distance traveled and the average speed?',
    icon: <Lightbulb size={18} className="text-amber-500" />,
  },
  {
    title: 'Write a full Python script',
    subtitle: 'Complete logic with instructions',
    mode: 'code',
    prompt: 'Create a complete Python student grade calculator script that accepts multiple subjects, computes the weighted average, assigns a letter grade, and prints a formatted summary.',
    icon: <MessageSquare size={18} className="text-blue-500" />,
  },
];

const TEXT_EXTENSIONS = [
  '.txt', '.md', '.csv', '.json', '.xml', '.yaml', '.yml',
  '.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.c', '.cpp',
  '.h', '.cs', '.php', '.rb', '.go', '.rs', '.sql', '.html', '.css', '.scss', '.sh',
];

function createEmptySession(mode: AIMode = 'general'): ChatSession {
  return {
    id: `ai_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: 'New chat',
    mode,
    messages: [],
    updatedAt: new Date().toISOString(),
  };
}

function readFileAsBase64(file: File): Promise<{ dataUrl: string; base64: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      resolve({ dataUrl, base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl });
    };
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsText(file);
  });
}

export function BetaAIPage() {
  const { currentUser, createPost, setActiveTab } = useAuth();
  const storageKey = `fc_beta_ai_chats_${currentUser.id}`;

  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as ChatSession[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage read errors
    }
    return [createEmptySession()];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(() => sessions[0]?.id || '');
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [sharedMsgId, setSharedMsgId] = useState<string | null>(null);
  const [showSidebar, setShowSidebar] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [attachError, setAttachError] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const endOfChatRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync sessions when switching accounts
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as ChatSession[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSessions(parsed);
          setActiveSessionId(parsed[0].id);
          return;
        }
      }
    } catch {
      // ignore
    }
    const fresh = createEmptySession();
    setSessions([fresh]);
    setActiveSessionId(fresh.id);
  }, [storageKey]);

  // Persist sessions safely to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(sessions.slice(0, 30)));
    } catch {
      // Quota safeguard: keep latest 10 sessions
      try {
        localStorage.setItem(storageKey, JSON.stringify(sessions.slice(0, 10)));
      } catch {
        // Ignore
      }
    }
  }, [sessions, storageKey]);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || sessions[0],
    [sessions, activeSessionId]
  );

  useEffect(() => {
    endOfChatRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
  }, [activeSession?.messages.length, activeSession?.messages[activeSession.messages.length - 1]?.text, isStreaming]);

  // Abort stream on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleNewChat = (mode: AIMode = activeSession?.mode || 'general') => {
    abortRef.current?.abort();
    setIsStreaming(false);
    const fresh = createEmptySession(mode);
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setInput('');
    setAttachments([]);
    setAttachError('');
    setShowSidebar(false);
    textareaRef.current?.focus();
  };

  const handleDeleteSession = (id: string) => {
    if (id === activeSessionId) {
      abortRef.current?.abort();
      setIsStreaming(false);
    }
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (next.length === 0) {
        const fresh = createEmptySession();
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (id === activeSessionId) {
        setActiveSessionId(next[0].id);
      }
      return next;
    });
    setConfirmDeleteId(null);
  };

  const handleModeChange = (mode: AIMode) => {
    if (!activeSession) return;
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSession.id ? { ...s, mode } : s))
    );
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setAttachError('');

    const added: ChatAttachment[] = [];
    for (const file of Array.from(files).slice(0, 6)) {
      const lower = file.name.toLowerCase();
      const isImage = file.type.startsWith('image/');
      const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');
      const isText = file.type.startsWith('text/') || TEXT_EXTENSIONS.some((ext) => lower.endsWith(ext));

      if (!isImage && !isPdf && !isText) {
        setAttachError(`Unsupported file "${file.name}". Attach an image, PDF, code, or text file.`);
        continue;
      }
      if (file.size > 12 * 1024 * 1024) {
        setAttachError(`"${file.name}" is over 12 MB. Please pick a smaller file.`);
        continue;
      }

      try {
        if (isText) {
          const textContent = await readFileAsText(file);
          added.push({
            id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            mimeType: file.type || 'text/plain',
            kind: 'text',
            textContent: textContent.slice(0, 80000),
          });
        } else {
          const { dataUrl, base64 } = await readFileAsBase64(file);
          added.push({
            id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            mimeType: isPdf ? 'application/pdf' : file.type || 'image/png',
            kind: isPdf ? 'pdf' : 'image',
            data: base64,
            previewUrl: isImage ? dataUrl : undefined,
          });
        }
      } catch (err) {
        setAttachError(err instanceof Error ? err.message : `Could not attach ${file.name}.`);
      }
    }

    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added]);
    }
  };

  const sendMessage = async (customPrompt?: string, overrideMode?: AIMode) => {
    if (!activeSession || isStreaming) return;
    const rawText = (customPrompt ?? input).trim();
    const currentAttachments = customPrompt ? [] : attachments;

    if (!rawText && currentAttachments.length === 0) return;

    const textFileBlocks = currentAttachments
      .filter((a) => a.kind === 'text' && a.textContent)
      .map((a) => `\n\n--- File: ${a.name} ---\n\`\`\`\n${a.textContent}\n\`\`\``)
      .join('');

    const fullUserPromptForApi = `${rawText}${textFileBlocks}`.trim() || 'Please analyze the attached file completely.';
    const binaryAttachments = currentAttachments
      .filter((a) => (a.kind === 'image' || a.kind === 'pdf') && a.data)
      .map((a) => ({ mimeType: a.mimeType, data: a.data!, name: a.name }));

    const userMsg: ChatMessage = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      text: rawText || (currentAttachments.length > 0 ? `Attached ${currentAttachments.map((a) => a.name).join(', ')}` : ''),
      attachments: currentAttachments.map((a) => ({
        name: a.name,
        mimeType: a.mimeType,
        kind: a.kind,
      })),
      createdAt: new Date().toISOString(),
    };

    const assistantMsgId = `msg_a_${Date.now() + 1}`;
    const assistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      text: '',
      createdAt: new Date().toISOString(),
    };

    const targetMode = overrideMode || activeSession.mode;
    const priorHistory = activeSession.messages
      .filter((m) => !m.error && m.text.trim())
      .map((m) => ({
        role: m.role,
        text: m.text,
      }));

    const apiMessages = [
      ...priorHistory,
      {
        role: 'user' as const,
        text: fullUserPromptForApi,
        attachments: binaryAttachments.length > 0 ? binaryAttachments : undefined,
      },
    ];

    const sessionId = activeSession.id;
    const isFirstTurn = activeSession.messages.length === 0;
    const newTitle = isFirstTurn
      ? (rawText || currentAttachments[0]?.name || 'New chat').slice(0, 40)
      : activeSession.title;

    setSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              title: newTitle,
              mode: targetMode,
              updatedAt: new Date().toISOString(),
              messages: [...s.messages, userMsg, assistantMsg],
            }
          : s
      )
    );

    if (!customPrompt) {
      setInput('');
      setAttachments([]);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
    setAttachError('');
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const appendDelta = (chunk: string) => {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === assistantMsgId ? { ...m, text: m.text + chunk } : m
                ),
              }
            : s
        )
      );
    };

    const setAssistantError = (errText: string) => {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, text: m.text ? `${m.text}\n\n${errText}` : errText, error: true }
                    : m
                ),
              }
            : s
        )
      );
    };

    try {
      const response = await fetch('/api/beta-ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: apiMessages, mode: targetMode }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let message = `Request failed (${response.status}).`;
        try {
          const data = (await response.json()) as { error?: string };
          if (data.error) message = data.error;
        } catch {
          // ignore
        }
        setAssistantError(message);
        return;
      }

      if (!response.body) {
        setAssistantError('No response stream received from server.');
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';

        for (const frame of frames) {
          const lines = frame.split('\n');
          let eventName = 'message';
          let dataRaw = '';
          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataRaw += line.slice(5).trim();
            }
          }
          if (!dataRaw) continue;
          try {
            const payload = JSON.parse(dataRaw) as { text?: string; error?: string };
            if (eventName === 'delta' && payload.text) {
              appendDelta(payload.text);
            } else if (eventName === 'error' && payload.error) {
              setAssistantError(payload.error);
            }
          } catch {
            // Skip malformed SSE chunk
          }
        }
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        return;
      }
      setAssistantError(
        err instanceof Error ? err.message : 'Network error. Please try again.'
      );
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const handleRetryLast = () => {
    if (!activeSession || isStreaming) return;
    const msgs = activeSession.messages;
    const lastUserIdx = [...msgs].map((m) => m.role).lastIndexOf('user');
    if (lastUserIdx === -1) return;
    const lastUserText = msgs[lastUserIdx].text;
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id ? { ...s, messages: s.messages.slice(0, lastUserIdx) } : s
      )
    );
    window.setTimeout(() => {
      void sendMessage(lastUserText, activeSession.mode);
    }, 50);
  };

  const handleCopyMessage = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(msgId);
      window.setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleShareToFeed = (msgId: string, text: string) => {
    const trimmed = text.length > 2000 ? `${text.slice(0, 2000)}...` : text;
    createPost(`🤖 Shared from Beta AI:\n\n${trimmed}`, undefined, 'public');
    setSharedMsgId(msgId);
    window.setTimeout(() => {
      setSharedMsgId(null);
      setActiveTab('home');
    }, 700);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  return (
    <div className="h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] md:h-[calc(100dvh-3.5rem)] w-full max-w-6xl mx-auto flex bg-white dark:bg-slate-900 border-x border-slate-200/80 dark:border-slate-800 overflow-hidden relative min-w-0">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,application/pdf,.txt,.md,.csv,.json,.js,.jsx,.ts,.tsx,.py,.java,.c,.cpp,.cs,.php,.html,.css,.sql,.xml,.yaml,.yml,.sh"
        onChange={(e) => {
          void handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Mobile Drawer Backdrop */}
      {showSidebar && (
        <div
          onClick={() => setShowSidebar(false)}
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
        />
      )}

      {/* Left History Panel */}
      <aside
        className={`${
          showSidebar ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        } fixed md:static top-14 bottom-0 left-0 z-40 w-64 bg-slate-50 dark:bg-slate-950/80 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 shrink-0`}
      >
        <div className="p-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleNewChat()}
            className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus size={15} />
            New Chat
          </button>
          <button
            type="button"
            onClick={() => setShowSidebar(false)}
            className="md:hidden p-2 rounded-xl text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close history"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          <p className="px-2.5 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Recent Chats
          </p>
          {sessions.map((s) => {
            const isActive = s.id === activeSession?.id;
            return (
              <div
                key={s.id}
                className={`group rounded-xl transition-colors ${
                  isActive
                    ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70'
                }`}
              >
                {confirmDeleteId === s.id ? (
                  <div className="p-2 flex items-center justify-between gap-1.5 text-[11px]">
                    <span className="font-semibold text-red-600 dark:text-red-400 truncate">Delete?</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDeleteSession(s.id)}
                        className="px-2 py-1 rounded-md bg-red-600 text-white font-bold cursor-pointer"
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 rounded-md bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 pr-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSessionId(s.id);
                        setShowSidebar(false);
                      }}
                      className="flex-1 min-w-0 flex items-center gap-2 px-2.5 py-2 text-left text-xs font-medium cursor-pointer"
                    >
                      <MessageSquare size={13} className="shrink-0 opacity-70" />
                      <span className="truncate">{s.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(s.id)}
                      className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100 focus:opacity-100 text-slate-400 hover:text-red-500 transition-opacity cursor-pointer"
                      title="Delete chat"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </aside>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Header */}
        <header className="px-3.5 sm:px-5 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setShowSidebar(true)}
              className="md:hidden p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              aria-label="Open chat history"
            >
              <PanelLeft size={18} />
            </button>
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Sparkles size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
                  Beta AI
                </h1>
                <span className="px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold tracking-wide uppercase">
                  Beta
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Code, assignments, essays, math & anything you need
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleNewChat()}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer transition-colors"
          >
            <Plus size={14} />
            New
          </button>
        </header>

        {/* Mode Selector Strip */}
        <div className="px-3.5 sm:px-5 py-2 border-b border-slate-100 dark:border-slate-800/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 bg-slate-50/60 dark:bg-slate-950/30">
          {MODE_OPTIONS.map((m) => {
            const active = activeSession?.mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleModeChange(m.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
                title={m.desc}
              >
                {m.icon}
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-5 space-y-5">
          {!activeSession || activeSession.messages.length === 0 ? (
            <div className="max-w-2xl mx-auto py-6 sm:py-10 space-y-6">
              <div className="text-center space-y-2.5">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-lg">
                  <Sparkles size={28} />
                </div>
                <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-white">
                  Ano ang maipagawa mo kay Beta AI?
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Ask anything — complete runnable code, full essays, homework solutions, math steps, or attach a photo/PDF/code file.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => void sendMessage(item.prompt, item.mode)}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50/60 dark:hover:bg-indigo-950/30 border border-slate-200/80 dark:border-slate-700/80 hover:border-indigo-400 dark:hover:border-indigo-600 text-left transition-all cursor-pointer group space-y-1.5"
                  >
                    <div className="flex items-center gap-2">
                      {item.icon}
                      <span className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-indigo-700 dark:group-hover:text-indigo-300">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{item.subtitle}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-5">
              {activeSession.messages.map((msg, idx) => {
                const isUser = msg.role === 'user';
                const isLastAssistant = !isUser && idx === activeSession.messages.length - 1;

                if (isUser) {
                  return (
                    <div key={msg.id} className="flex items-start justify-end gap-2.5">
                      <div className="max-w-[85%] sm:max-w-[75%] space-y-1.5">
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="flex flex-wrap justify-end gap-1.5">
                            {msg.attachments.map((att, aIdx) => (
                              <span
                                key={aIdx}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-medium"
                              >
                                {att.kind === 'image' ? <ImageIcon size={12} /> : <FileText size={12} />}
                                <span className="truncate max-w-[160px]">{att.name}</span>
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="rounded-2xl rounded-tr-sm bg-indigo-600 text-white px-4 py-2.5 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed shadow-xs">
                          {msg.text}
                        </div>
                      </div>
                      <Avatar
                        src={currentUser.avatar}
                        alt={currentUser.name}
                        className="w-8 h-8 rounded-full shrink-0 mt-0.5"
                        iconSize={15}
                      />
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex items-start gap-2.5 sm:gap-3">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                      <Sparkles size={15} />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      {msg.error ? (
                        <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs sm:text-sm space-y-2">
                          <div className="flex items-start gap-2">
                            <AlertCircle size={16} className="shrink-0 mt-0.5" />
                            <p className="leading-relaxed">{msg.text}</p>
                          </div>
                          {isLastAssistant && (
                            <button
                              type="button"
                              onClick={handleRetryLast}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                            >
                              <RotateCcw size={12} />
                              Try again
                            </button>
                          )}
                        </div>
                      ) : msg.text ? (
                        <div className="rounded-2xl rounded-tl-sm bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 px-4 py-3">
                          <MarkdownRenderer content={msg.text} />
                          {isStreaming && isLastAssistant && (
                            <span className="inline-block w-2 h-4 ml-1 bg-indigo-500 animate-pulse align-middle rounded-xs" />
                          )}
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 text-xs text-slate-500 dark:text-slate-400">
                          <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" />
                          <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce [animation-delay:120ms]" />
                          <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce [animation-delay:240ms]" />
                          <span className="ml-1 font-medium">Beta AI is thinking...</span>
                        </div>
                      )}

                      {!msg.error && msg.text && !(isStreaming && isLastAssistant) && (
                        <div className="flex items-center gap-2 pl-1">
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(msg.id, msg.text)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
                          >
                            {copiedMsgId === msg.id ? (
                              <>
                                <Check size={12} className="text-emerald-500" />
                                <span className="text-emerald-500">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy size={12} />
                                Copy
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShareToFeed(msg.id, msg.text)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                          >
                            {sharedMsgId === msg.id ? (
                              <>
                                <Check size={12} className="text-emerald-500" />
                                <span className="text-emerald-500">Shared!</span>
                              </>
                            ) : (
                              <>
                                <Share2 size={12} />
                                Share to Feed
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={endOfChatRef} />
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="p-3 sm:p-4 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
          <div className="max-w-3xl mx-auto space-y-2">
            {attachError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400 px-1">{attachError}</p>
            )}

            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 px-1">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    {att.previewUrl ? (
                      <img src={att.previewUrl} alt="" className="w-7 h-7 rounded-lg object-cover" />
                    ) : (
                      <span className="w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                        <FileText size={14} />
                      </span>
                    )}
                    <span className="max-w-[140px] truncate font-medium text-slate-700 dark:text-slate-200">
                      {att.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                      className="text-slate-400 hover:text-red-500 cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-end gap-2 bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-indigo-500/40 focus-within:border-indigo-500 transition-all">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isStreaming}
                title="Attach photo, PDF, or code file"
                aria-label="Attach file"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                <Paperclip size={18} />
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
                }}
                onKeyDown={handleKeyDown}
                placeholder="Ask Beta AI anything — code, assignments, math, essays..."
                className="flex-1 bg-transparent border-none outline-none resize-none text-sm text-slate-900 dark:text-white placeholder-slate-400 py-2 px-1 max-h-40 leading-snug"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStop}
                  aria-label="Stop generating"
                  className="w-9 h-9 rounded-xl bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer shadow-xs"
                >
                  <Square size={14} className="fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void sendMessage()}
                  disabled={!input.trim() && attachments.length === 0}
                  aria-label="Send message"
                  className="w-9 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white disabled:text-slate-500 flex items-center justify-center shrink-0 transition-colors cursor-pointer shadow-xs disabled:cursor-not-allowed"
                >
                  <Send size={16} />
                </button>
              )}
            </div>
            <p className="text-[10px] text-center text-slate-400">
              Beta AI can make mistakes — double-check important code, formulas, or facts.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
