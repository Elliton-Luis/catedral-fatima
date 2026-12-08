import type { CathedralDatabase, Session } from '../domain/models';
import { createSeedDatabase, SCHEMA_VERSION } from '../domain/seed';

const DB_STORAGE_KEY = 'catedral_fatima_mvp_db_v1';
const SESSION_STORAGE_KEY = 'catedral_fatima_mvp_session_v1';
const BROADCAST_CHANNEL_NAME = 'catedral_fatima_mvp_sync_v1';

type SyncListener = (reason: 'db' | 'session') => void;

export interface StorageRepository {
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
          this.channel.onmessage = (event: MessageEvent<{ reason?: 'db' | 'session' }>) => {
            const reason = event.data?.reason ?? 'db';
            this.notifyLocal(reason);
          };
        } catch {
          this.channel = null;
        }
      }

      this.boundStorageHandler = (event: StorageEvent) => {
        if (event.key === DB_STORAGE_KEY) {
          this.notifyLocal('db');
        } else if (event.key === SESSION_STORAGE_KEY) {
          this.notifyLocal('session');
        }
      };
      window.addEventListener('storage', this.boundStorageHandler);
    }
  }

  private notifyLocal(reason: 'db' | 'session'): void {
    this.listeners.forEach((listener) => {
      try {
        listener(reason);
      } catch {
        // Ignore subscriber errors to keep sync resilient
      }
    });
  }

  private broadcast(reason: 'db' | 'session'): void {
    this.notifyLocal(reason);
    if (this.channel) {
      try {
        this.channel.postMessage({ reason, at: Date.now() });
      } catch {
        // Ignore channel errors
      }
    }
  }

  loadDatabase(): CathedralDatabase {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createSeedDatabase();
    }
    try {
      const raw = window.localStorage.getItem(DB_STORAGE_KEY);
      if (!raw) {
        const seeded = createSeedDatabase();
        this.saveDatabase(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw) as CathedralDatabase;
      if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION || !Array.isArray(parsed.openingSchedules)) {
        const seeded = createSeedDatabase();
        this.saveDatabase(seeded);
        return seeded;
      }
      return parsed;
    } catch {
      const seeded = createSeedDatabase();
      this.saveDatabase(seeded);
      return seeded;
    }
  }

  saveDatabase(db: CathedralDatabase): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    }
    this.broadcast('db');
  }

  resetDatabase(now: Date = new Date()): CathedralDatabase {
    const seeded = createSeedDatabase(now);
    this.saveDatabase(seeded);
    return seeded;
  }

  loadSession(): Session | null {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    try {
      const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as Session;
    } catch {
      return null;
    }
  }

  saveSession(session: Session | null): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (session === null) {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
      } else {
        window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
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
export function createMemoryRepository(initialDb?: CathedralDatabase): StorageRepository {
  let db: CathedralDatabase = initialDb ?? createSeedDatabase();
  let session: Session | null = null;
  const listeners = new Set<SyncListener>();

  const notify = (reason: 'db' | 'session') => {
    listeners.forEach((l) => l(reason));
  };

  return {
    loadDatabase: () => structuredClone(db),
    saveDatabase: (next) => {
      db = structuredClone(next);
      notify('db');
    },
    resetDatabase: (now?: Date) => {
      db = createSeedDatabase(now);
      notify('db');
      return structuredClone(db);
    },
    loadSession: () => (session ? structuredClone(session) : null),
    saveSession: (next) => {
      session = next ? structuredClone(next) : null;
      notify('session');
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
