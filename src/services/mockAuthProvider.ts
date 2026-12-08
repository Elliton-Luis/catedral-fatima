import type { PasskeyAuthProviderContract, Session, UserRole } from '../domain/models';
import { getNowFromClock, toBahiaIso } from '../domain/dateUtils';
import type { StorageRepository } from './storageRepository';

const SESSION_DURATION_MS = 8 * 60 * 60 * 1000; // 8 hours
export const REAUTH_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Implementação demonstrativa do contrato de autenticação por Passkeys.
 * NÃO coleta, NÃO solicita e NÃO armazena dados biométricos reais.
 */
export class DemoPasskeyAuthProvider implements PasskeyAuthProviderContract {
  private repo: StorageRepository;

  constructor(repo: StorageRepository) {
    this.repo = repo;
  }

  async isSupported(): Promise<boolean> {
    return true;
  }

  async beginAuthentication(_userHint?: string): Promise<{ challengeId: string; rpId: string }> {
    return {
      challengeId: `demo_challenge_${Date.now()}`,
      rpId: typeof window !== 'undefined' ? window.location.hostname : 'catedral-demo.local',
    };
  }

  async completeAuthentication(
    _challengeId: string,
    preferredRole: UserRole = 'secretaria'
  ): Promise<Session> {
    const db = this.repo.loadDatabase();
    const now = getNowFromClock(db.demoClock);
    const user =
      db.users.find((u) => u.role === preferredRole && u.active) ??
      db.users.find((u) => u.active);

    if (!user) {
      throw new Error('Nenhum acesso ativo encontrado.');
    }

    const nowIso = toBahiaIso(now);
    const expiresAt = toBahiaIso(new Date(now.getTime() + SESSION_DURATION_MS));

    const session: Session = {
      token: `demo_tok_${Math.random().toString(36).slice(2, 12)}`,
      userId: user.id,
      userName: user.name,
      role: user.role,
      createdAt: nowIso,
      expiresAt,
      lastReauthenticatedAt: nowIso,
      authMethod: 'passkey_demo',
    };

    // Update lastAccessAt
    user.lastAccessAt = nowIso;
    this.repo.saveDatabase(db);
    this.repo.saveSession(session);
    return session;
  }

  async reauthenticate(sessionToken: string): Promise<Session> {
    const current = this.repo.loadSession();
    if (!current || current.token !== sessionToken) {
      throw new Error('Sessão encerrada. Entre novamente para continuar.');
    }
    const db = this.repo.loadDatabase();
    const now = getNowFromClock(db.demoClock);
    const updated: Session = {
      ...current,
      lastReauthenticatedAt: toBahiaIso(now),
      expiresAt: toBahiaIso(new Date(now.getTime() + SESSION_DURATION_MS)),
    };
    this.repo.saveSession(updated);
    return updated;
  }
}
