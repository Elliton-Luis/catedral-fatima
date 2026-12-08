import type { CathedralDatabase, Session } from '../domain/models';
import {
  createSeedDatabase,
  DEFAULT_CHURCH_ID,
  getAvailableChurches,
  SCHEMA_VERSION,
} from '../domain/seed';

const ACTIVE_CHURCH_KEY = 'igrejas_platform_active_church_v1';
const DB_KEY_PREFIX = 'igrejas_platform_db_';
const SESSION_KEY_PREFIX = 'igrejas_platform_session_';
const BROADCAST_CHANNEL_NAME = 'igrejas_platform_sync_v1';

type SyncListener = (reason: 'db' | 'session' | 'church') => void;

export interface StorageRepository {
  getActiveChurchId(): string;
  setActiveChurchId(churchId: string): void;
  loadDatabase(): CathedralDatabase;
  saveDatabase(db: CathedralDatabase): void;
  resetDatabase(now?: Date): CathedralDatabase;
  loadSession(): Session | null;
  saveSession(session: Session | null): void;
  subscribe(listener: SyncListener): () => void;
}

class BrowserStorageRepository implements StorageRepository {
  private listeners = new Set<SyncListener>();
  private channel: BroadcastChannel | null = null;
  private boundStorageHandler: ((e: StorageEvent) => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      if ('BroadcastChannel' in window) {
        try {
          this.channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
          this.channel.onmessage = (
            event: MessageEvent<{ reason?: 'db' | 'session' | 'church' }>
          ) => {
            const reason = event.data?.reason ?? 'db';
            this.notifyLocal(reason);
          };
        } catch {
          this.channel = null;
        }
      }

      this.boundStorageHandler = (event: StorageEvent) => {
        if (!event.key) return;
        if (event.key === ACTIVE_CHURCH_KEY) {
          this.notifyLocal('church');
        } else if (event.key.startsWith(DB_KEY_PREFIX)) {
          this.notifyLocal('db');
        } else if (event.key.startsWith(SESSION_KEY_PREFIX)) {
          this.notifyLocal('session');
        }
      };
      window.addEventListener('storage', this.boundStorageHandler);
    }
  }

  private getDbKey(churchId: string): string {
    return `${DB_KEY_PREFIX}${churchId}_v1`;
  }

  private getSessionKey(churchId: string): string {
    return `${SESSION_KEY_PREFIX}${churchId}_v1`;
  }

  private notifyLocal(reason: 'db' | 'session' | 'church'): void {
    this.listeners.forEach((listener) => {
      try {
        listener(reason);
      } catch {
        // Ignore subscriber errors to keep sync resilient
      }
    });
  }

  private broadcast(reason: 'db' | 'session' | 'church'): void {
    this.notifyLocal(reason);
    if (this.channel) {
      try {
        this.channel.postMessage({ reason, at: Date.now() });
      } catch {
        // Ignore channel errors
      }
    }
  }

  getActiveChurchId(): string {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_CHURCH_ID;
    }
    const stored = window.localStorage.getItem(ACTIVE_CHURCH_KEY);
    if (!stored) return DEFAULT_CHURCH_ID;
    const exists = getAvailableChurches().some((c) => c.id === stored);
    return exists ? stored : DEFAULT_CHURCH_ID;
  }

  setActiveChurchId(churchId: string): void {
    const exists = getAvailableChurches().some((c) => c.id === churchId);
    const validId = exists ? churchId : DEFAULT_CHURCH_ID;
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ACTIVE_CHURCH_KEY, validId);
    }
    this.broadcast('church');
  }

  loadDatabase(): CathedralDatabase {
    const churchId = this.getActiveChurchId();
    if (typeof window === 'undefined' || !window.localStorage) {
      return createSeedDatabase(new Date(), churchId);
    }
    try {
      const raw = window.localStorage.getItem(this.getDbKey(churchId));
      if (!raw) {
        const seeded = createSeedDatabase(new Date(), churchId);
        this.saveDatabase(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw) as CathedralDatabase;
      if (
        !parsed ||
        parsed.schemaVersion !== SCHEMA_VERSION ||
        !Array.isArray(parsed.openingSchedules)
      ) {
        const seeded = createSeedDatabase(new Date(), churchId);
        this.saveDatabase(seeded);
        return seeded;
      }
      return parsed;
    } catch {
      const seeded = createSeedDatabase(new Date(), churchId);
      this.saveDatabase(seeded);
      return seeded;
    }
  }

  saveDatabase(db: CathedralDatabase): void {
    const churchId = this.getActiveChurchId();
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(this.getDbKey(churchId), JSON.stringify(db));
    }
    this.broadcast('db');
  }

  resetDatabase(now: Date = new Date()): CathedralDatabase {
    const churchId = this.getActiveChurchId();
    const seeded = createSeedDatabase(now, churchId);
    this.saveDatabase(seeded);
    return seeded;
  }

  loadSession(): Session | null {
    const churchId = this.getActiveChurchId();
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    try {
      const raw = window.localStorage.getItem(this.getSessionKey(churchId));
      if (!raw) return null;
      return JSON.parse(raw) as Session;
    } catch {
      return null;
    }
  }

  saveSession(session: Session | null): void {
    const churchId = this.getActiveChurchId();
    if (typeof window !== 'undefined' && window.localStorage) {
      if (session === null) {
        window.localStorage.removeItem(this.getSessionKey(churchId));
      } else {
        window.localStorage.setItem(this.getSessionKey(churchId), JSON.stringify(session));
      }
    }
    this.broadcast('session');
  }

  subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const storageRepository: StorageRepository = new BrowserStorageRepository();

/**
 * In-memory repository for isolated unit tests.
 */
export function createMemoryRepository(
  initialDb?: CathedralDatabase,
  initialChurchId: string = DEFAULT_CHURCH_ID
): StorageRepository {
  let activeChurchId = initialChurchId;
  const dbs = new Map<string, CathedralDatabase>();
  const sessions = new Map<string, Session | null>();
  if (initialDb) {
    dbs.set(activeChurchId, structuredClone(initialDb));
  }
  const listeners = new Set<SyncListener>();

  const notify = (reason: 'db' | 'session' | 'church') => {
    listeners.forEach((l) => l(reason));
  };

  return {
    getActiveChurchId: () => activeChurchId,
    setActiveChurchId: (churchId: string) => {
      activeChurchId = churchId;
      notify('church');
    },
    loadDatabase: () => {
      if (!dbs.has(activeChurchId)) {
        dbs.set(activeChurchId, createSeedDatabase(new Date(), activeChurchId));
      }
      return structuredClone(dbs.get(activeChurchId)!);
    },
    saveDatabase: (next) => {
      dbs.set(activeChurchId, structuredClone(next));
      notify('db');
    },
    resetDatabase: (now?: Date) => {
      const seeded = createSeedDatabase(now, activeChurchId);
      dbs.set(activeChurchId, structuredClone(seeded));
      notify('db');
      return seeded;
    },
    loadSession: () => {
      const s = sessions.get(activeChurchId) ?? null;
      return s ? structuredClone(s) : null;
    },
    saveSession: (next) => {
      sessions.set(activeChurchId, next ? structuredClone(next) : null);
      notify('session');
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
