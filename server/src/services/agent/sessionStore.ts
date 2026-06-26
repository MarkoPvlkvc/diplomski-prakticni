import type { ChatMessage } from "@shared/schemas";

export interface ChatSession {
  id: string;
  messages: ChatMessage[];
  createdAt: number;
  lastActiveAt: number;
}

export interface SessionStore {
  get(id: string): ChatSession | undefined;
  getOrCreate(id: string): ChatSession;
  append(id: string, message: ChatMessage): void;
  clear(id: string): void;
}

export function createSessionStore(opts: { ttlMs: number }): SessionStore {
  const sessions = new Map<string, ChatSession>();

  function isExpired(s: ChatSession): boolean {
    return Date.now() - s.lastActiveAt > opts.ttlMs;
  }

  function getFresh(id: string): ChatSession | undefined {
    const s = sessions.get(id);
    if (!s) return undefined;
    if (isExpired(s)) {
      sessions.delete(id);
      return undefined;
    }
    return s;
  }

  const store: SessionStore = {
    get(id) {
      return getFresh(id);
    },
    getOrCreate(id) {
      const fresh = getFresh(id);
      if (fresh) return fresh;
      const now = Date.now();
      const s: ChatSession = { id, messages: [], createdAt: now, lastActiveAt: now };
      sessions.set(id, s);
      return s;
    },
    append(id, message) {
      const s = store.getOrCreate(id);
      s.messages.push(message);
      s.lastActiveAt = Date.now();
    },
    clear(id) {
      sessions.delete(id);
    },
  };
  return store;
}
