import type {
  AdminDashboardData,
  Announcement,
  AnnouncementCategory,
  ApiErrorShape,
  AuditEntityType,
  AuditLog,
  CathedralDatabase,
  ChurchSummary,
  ComputedOccurrence,
  DayOfWeek,
  EventCategory,
  EventOccurrence,
  OpeningOverride,
  OpeningOverrideKind,
  OpeningSchedule,
  Priest,
  PriestTitle,
  PublicOverview,
  RecurringEvent,
  Session,
  Settings,
  User,
  UserRole,
} from '../domain/models';
import { getAvailableChurches } from '../domain/seed';
import {
  addDaysToDateKey,
  getMonthDateKeys,
  getNowFromClock,
  toBahiaDateKey,
  toBahiaIso,
} from '../domain/dateUtils';
import {
  buildRecurringOccurrenceId,
  computeOpeningStatus,
  getActiveAnnouncements,
  getAdminReminders,
  getComputedOccurrencesInRange,
  getNextUpcomingByFilter,
  getPendingConfirmations,
  getUrgentAnnouncements,
  isMassCategory,
} from '../domain/rules';
import { validateImportedChurchJson } from '../domain/importValidation';
import { buildUsualSchedule } from '../domain/usualSchedule';
import { DemoPasskeyAuthProvider, REAUTH_WINDOW_MS } from './mockAuthProvider';
import { storageRepository, type StorageRepository } from './storageRepository';

export class MockApiError extends Error {
  code: ApiErrorShape['code'];

  constructor(code: ApiErrorShape['code'], message: string) {
    super(message);
    this.name = 'MockApiError';
    this.code = code;
  }
}

export interface MockApiOptions {
  latencyMs?: number;
  repository?: StorageRepository;
}

export interface UpdateOpeningInput {
  kind: OpeningOverrideKind;
  expiresAt?: string;
  reason?: string;
}

export interface ConfirmConfessionInput {
  occurrenceId: string;
  decision: 'yes' | 'no' | 'unsure';
  priestIds?: string[];
  priestPending?: boolean;
  startTime?: string;
  endTime?: string;
  notes?: string;
  cancellationReason?: string;
}

export interface UpdateOccurrenceInput {
  occurrenceId: string;
  scope: 'single' | 'future';
  title?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  priestIds?: string[];
  notes?: string;
}

export interface SaveAnnouncementInput {
  title?: string;
  content: string;
  category?: AnnouncementCategory;
  important: boolean;
  expiresAt?: string;
}

export interface SavePriestInput {
  id?: string;
  title: PriestTitle;
  name: string;
  photoUrl?: string;
  active: boolean;
}

export interface CreateRecurringEventInput {
  title: string;
  category: EventCategory;
  daysOfWeek: DayOfWeek[];
  startTime: string;
  endTime: string;
  location: string;
  defaultPriestIds: string[];
  requiresConfirmation: boolean;
  notes?: string;
}

export interface CreateSingleOccurrenceInput {
  title: string;
  category: EventCategory;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location: string;
  priestIds?: string[];
  notes?: string;
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function makeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 2);
  if (parts.length === 0) return name.slice(0, 2).toUpperCase();
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

export class MockApiService {
  private repo: StorageRepository;
  private authProvider: DemoPasskeyAuthProvider;
  private latencyMs: number;
  private simulateFailure = false;

  constructor(options: MockApiOptions = {}) {
    this.repo = options.repository ?? storageRepository;
    this.authProvider = new DemoPasskeyAuthProvider(this.repo);
    this.latencyMs = options.latencyMs ?? 70;
  }

  subscribe(listener: (reason: 'db' | 'session' | 'church') => void): () => void {
    return this.repo.subscribe(listener);
  }

  // ==================== MULTI-CHURCH / JSON ====================

  async getChurches(): Promise<{ activeChurchId: string; churches: ChurchSummary[] }> {
    return {
      activeChurchId: this.repo.getActiveChurchId(),
      churches: getAvailableChurches(),
    };
  }

  async switchChurch(churchId: string): Promise<void> {
    this.repo.setActiveChurchId(churchId);
  }

  async exportChurchJson(): Promise<string> {
    const db = this.repo.loadDatabase();
    return JSON.stringify(db, null, 2);
  }

  async importChurchJson(jsonText: string): Promise<void> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db, 'admin', true);

    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      throw new MockApiError('VALIDATION', 'O arquivo não é um JSON válido. Use um arquivo exportado por este sistema.');
    }

    const result = validateImportedChurchJson(parsed, {
      activeChurchId: this.repo.getActiveChurchId(),
      schemaVersion: db.schemaVersion,
    });
    if (!result.ok) {
      throw new MockApiError(
        'VALIDATION',
        `Nada foi importado. Corrija o arquivo:\n• ${result.errors.join('\n• ')}`
      );
    }

    const previous = structuredClone(db);
    // Substitui só os dados da igreja. Acessos (users), histórico (auditLogs)
    // e relógio de demonstração continuam sendo os desta instalação.
    const merged: CathedralDatabase = {
      ...db,
      ...result.data,
    };

    this.recordAudit(
      merged,
      session,
      'system',
      'json_import',
      'Importou configuração completa da igreja via JSON',
      { cathedralName: previous.settings.cathedralName },
      { cathedralName: merged.settings.cathedralName }
    );
    this.repo.saveDatabase(merged);
  }

  setLatency(ms: number): void {
    this.latencyMs = Math.max(0, ms);
  }

  setSimulateFailure(enabled: boolean): void {
    this.simulateFailure = enabled;
  }

  getSimulateFailure(): boolean {
    return this.simulateFailure;
  }

  private async simulateNetwork(isWrite: boolean): Promise<void> {
    if (this.latencyMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.latencyMs));
    }
    if (isWrite && typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new MockApiError(
        'OFFLINE',
        'Você está sem internet no momento. Reconecte-se para publicar alterações com segurança.'
      );
    }
    if (this.simulateFailure) {
      throw new MockApiError(
        'NETWORK_SIMULATED',
        'Falha de comunicação simulada. Tente novamente ou desative a simulação de falha no Modo Demonstração.'
      );
    }
  }

  private getNow(db: CathedralDatabase): Date {
    return getNowFromClock(db.demoClock);
  }

  private requireSession(db: CathedralDatabase, requiredRole?: UserRole, requireFreshReauth = false): Session {
    const session = this.repo.loadSession();
    if (!session) {
      throw new MockApiError('UNAUTHORIZED', 'É necessário entrar na secretaria para realizar esta ação.');
    }
    const now = this.getNow(db);
    if (now.getTime() >= new Date(session.expiresAt).getTime()) {
      this.repo.saveSession(null);
      throw new MockApiError('UNAUTHORIZED', 'Seu acesso expirou por segurança. Entre novamente para continuar.');
    }
    const user = db.users.find((u) => u.id === session.userId);
    if (!user || !user.active) {
      this.repo.saveSession(null);
      throw new MockApiError('UNAUTHORIZED', 'Este acesso foi revogado ou desativado.');
    }
    if (requiredRole === 'admin' && session.role !== 'admin') {
      throw new MockApiError(
        'FORBIDDEN',
        'Esta ação é exclusiva do Administrador responsável.'
      );
    }
    if (requireFreshReauth) {
      const reauthAge = now.getTime() - new Date(session.lastReauthenticatedAt).getTime();
      if (reauthAge > REAUTH_WINDOW_MS) {
        throw new MockApiError(
          'REAUTH_REQUIRED',
          'Por segurança, confirme sua identidade novamente antes desta alteração.'
        );
      }
    }
    return session;
  }

  private recordAudit(
    db: CathedralDatabase,
    session: Session,
    entityType: AuditEntityType,
    entityId: string,
    summary: string,
    previousValue: unknown,
    newValue: unknown
  ): AuditLog {
    const log: AuditLog = {
      id: uid('audit'),
      entityType,
      entityId,
      summary,
      previousValue: structuredClone(previousValue),
      newValue: structuredClone(newValue),
      timestamp: toBahiaIso(this.getNow(db)),
      actorUserId: session.userId,
      actorName: session.userName,
    };
    db.auditLogs.unshift(log);
    if (db.auditLogs.length > 200) {
      db.auditLogs = db.auditLogs.slice(0, 200);
    }
    return log;
  }

  // ==================== AUTH ====================

  async getSession(): Promise<Session | null> {
    const session = this.repo.loadSession();
    if (!session) return null;
    const db = this.repo.loadDatabase();
    const now = this.getNow(db);
    if (now.getTime() >= new Date(session.expiresAt).getTime()) {
      this.repo.saveSession(null);
      return null;
    }
    const user = db.users.find((u) => u.id === session.userId && u.active);
    if (!user) {
      this.repo.saveSession(null);
      return null;
    }
    return session;
  }

  async loginWithPasskeyDemo(role: UserRole = 'secretaria'): Promise<Session> {
    await this.simulateNetwork(false);
    const challenge = await this.authProvider.beginAuthentication();
    return this.authProvider.completeAuthentication(challenge.challengeId, role);
  }

  async reauthenticate(): Promise<Session> {
    await this.simulateNetwork(false);
    const current = this.repo.loadSession();
    if (!current) {
      throw new MockApiError('UNAUTHORIZED', 'Nenhuma sessão ativa para confirmar.');
    }
    return this.authProvider.reauthenticate(current.token);
  }

  async logout(): Promise<void> {
    this.repo.saveSession(null);
  }

  // ==================== PUBLIC QUERIES ====================

  async getPublicOverview(): Promise<PublicOverview> {
    await this.simulateNetwork(false);
    const db = this.repo.loadDatabase();
    const now = this.getNow(db);
    const todayKey = toBahiaDateKey(now);
    const horizonEnd = addDaysToDateKey(todayKey, 21);

    const occurrences = getComputedOccurrencesInRange(
      db.recurringEvents,
      db.occurrences,
      todayKey,
      horizonEnd,
      now
    );

    const openingStatus = computeOpeningStatus(db.openingSchedules, db.openingOverrides, now);
    const activeAnnouncements = getActiveAnnouncements(db.announcements, now);
    const urgentAnnouncements = getUrgentAnnouncements(db.announcements, now);
    const recentAnnouncements = activeAnnouncements.slice(0, 5);

    const nextMass = getNextUpcomingByFilter(occurrences, (o) => isMassCategory(o.category));
    const nextConfession = getNextUpcomingByFilter(occurrences, (o) => o.category === 'confissao');
    const nextActivity = getNextUpcomingByFilter(
      occurrences,
      (o) => !isMassCategory(o.category) && o.category !== 'confissao'
    );
    const todayOccurrences = occurrences.filter((o) => o.date === todayKey);

    return {
      nowIso: toBahiaIso(now),
      openingStatus,
      urgentAnnouncements,
      recentAnnouncements,
      nextMass,
      nextConfession,
      nextActivity,
      todayOccurrences,
      priests: db.priests,
      settings: db.settings,
      openingSchedules: db.openingSchedules,
      usualSchedule: buildUsualSchedule(db.recurringEvents, todayKey),
    };
  }

  async getCalendarMonth(year: number, month: number): Promise<{
    nowIso: string;
    occurrences: ComputedOccurrence[];
    priests: Priest[];
  }> {
    await this.simulateNetwork(false);
    const db = this.repo.loadDatabase();
    const now = this.getNow(db);
    const keys = getMonthDateKeys(year, month);
    const fromKey = keys[0]!;
    const toKey = keys[keys.length - 1]!;
    const occurrences = getComputedOccurrencesInRange(
      db.recurringEvents,
      db.occurrences,
      fromKey,
      toKey,
      now
    );
    return {
      nowIso: toBahiaIso(now),
      occurrences,
      priests: db.priests,
    };
  }

  async getPublicAnnouncements(): Promise<{
    nowIso: string;
    active: Announcement[];
  }> {
    await this.simulateNetwork(false);
    const db = this.repo.loadDatabase();
    const now = this.getNow(db);
    return {
      nowIso: toBahiaIso(now),
      active: getActiveAnnouncements(db.announcements, now),
    };
  }

  async getSettings(): Promise<Settings> {
    await this.simulateNetwork(false);
    return this.repo.loadDatabase().settings;
  }

  // ==================== ADMIN QUERIES ====================

  async getAdminDashboard(): Promise<AdminDashboardData> {
    await this.simulateNetwork(false);
    const db = this.repo.loadDatabase();
    this.requireSession(db);
    const now = this.getNow(db);
    const todayKey = toBahiaDateKey(now);
    const horizonEnd = addDaysToDateKey(todayKey, 7);

    const occurrences = getComputedOccurrencesInRange(
      db.recurringEvents,
      db.occurrences,
      todayKey,
      horizonEnd,
      now
    );
    const pendingConfirmations = getPendingConfirmations(occurrences);
    const reminders = getAdminReminders(pendingConfirmations, now);
    const todayOccurrences = occurrences.filter((o) => o.date === todayKey);
    const openingStatus = computeOpeningStatus(db.openingSchedules, db.openingOverrides, now);
    const activeAnnouncementsCount = getActiveAnnouncements(db.announcements, now).length;

    return {
      nowIso: toBahiaIso(now),
      openingStatus,
      pendingConfirmations,
      reminders,
      todayOccurrences,
      activeAnnouncementsCount,
      priests: db.priests,
      settings: db.settings,
    };
  }

  async getAllAnnouncementsAdmin(): Promise<{ nowIso: string; announcements: Announcement[] }> {
    await this.simulateNetwork(false);
    const db = this.repo.loadDatabase();
    this.requireSession(db);
    const now = this.getNow(db);
    return {
      nowIso: toBahiaIso(now),
      announcements: [...db.announcements].sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      ),
    };
  }

  async getRecurringEvents(): Promise<RecurringEvent[]> {
    await this.simulateNetwork(false);
    const db = this.repo.loadDatabase();
    this.requireSession(db);
    return db.recurringEvents;
  }

  async getOpeningSchedules(): Promise<OpeningSchedule[]> {
    await this.simulateNetwork(false);
    const db = this.repo.loadDatabase();
    this.requireSession(db);
    return db.openingSchedules;
  }

  async getPriests(): Promise<Priest[]> {
    await this.simulateNetwork(false);
    const db = this.repo.loadDatabase();
    this.requireSession(db);
    return db.priests;
  }

  async getAuditLogs(): Promise<AuditLog[]> {
    await this.simulateNetwork(false);
    const db = this.repo.loadDatabase();
    this.requireSession(db);
    return db.auditLogs;
  }

  async getUsers(): Promise<User[]> {
    await this.simulateNetwork(false);
    const db = this.repo.loadDatabase();
    this.requireSession(db, 'admin');
    return db.users;
  }

  // ==================== ADMIN MUTATIONS ====================

  async updateOpeningStatus(input: UpdateOpeningInput): Promise<{ auditId: string }> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db);
    const now = this.getNow(db);
    const nowIso = toBahiaIso(now);

    if (input.expiresAt && new Date(input.expiresAt).getTime() <= now.getTime()) {
      throw new MockApiError('VALIDATION', 'Escolha um horário futuro para o término.');
    }

    const previousOverrides = structuredClone(db.openingOverrides);

    if (input.kind === 'follow_schedule') {
      db.openingOverrides = [];
      const audit = this.recordAudit(
        db,
        session,
        'opening',
        'opening_status',
        'Retornou o funcionamento ao horário habitual',
        previousOverrides,
        []
      );
      this.repo.saveDatabase(db);
      return { auditId: audit.id };
    }

    const override: OpeningOverride = {
      id: uid('ov'),
      kind: input.kind,
      startsAt: nowIso,
      expiresAt: input.expiresAt,
      reason: input.reason?.trim() || undefined,
      updatedAt: nowIso,
      updatedByUserId: session.userId,
      updatedByName: session.userName,
    };

    db.openingOverrides = [override];

    const summaryMap: Record<Exclude<OpeningOverrideKind, 'follow_schedule'>, string> = {
      confirmed_open: 'Confirmou que a Catedral está aberta',
      confirmed_closed: 'Confirmou que a Catedral está fechada',
      exceptional_closed: input.reason?.trim()
        ? `Informou fechamento excepcional: ${input.reason.trim()}`
        : 'Informou fechamento excepcional da Catedral',
    };

    const audit = this.recordAudit(
      db,
      session,
      'opening',
      override.id,
      summaryMap[input.kind],
      previousOverrides,
      db.openingOverrides
    );

    this.repo.saveDatabase(db);
    return { auditId: audit.id };
  }

  async updateOpeningSchedule(schedule: OpeningSchedule): Promise<{ auditId: string }> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db);

    const idx = db.openingSchedules.findIndex((s) => s.id === schedule.id);
    if (idx === -1) {
      throw new MockApiError('NOT_FOUND', 'Horário habitual não encontrado.');
    }
    const previous = structuredClone(db.openingSchedules[idx]);
    db.openingSchedules[idx] = schedule;

    const audit = this.recordAudit(
      db,
      session,
      'opening',
      schedule.id,
      'Atualizou o horário habitual de funcionamento',
      previous,
      schedule
    );

    this.repo.saveDatabase(db);
    return { auditId: audit.id };
  }

  private findOrMaterializeOccurrence(
    db: CathedralDatabase,
    occurrenceId: string
  ): { occurrence: EventOccurrence; indexInDb: number } {
    const existingIdx = db.occurrences.findIndex((o) => o.id === occurrenceId);
    if (existingIdx !== -1) {
      return { occurrence: db.occurrences[existingIdx]!, indexInDb: existingIdx };
    }

    // Check if it's a virtual recurring occurrence: occ_<recId>_<YYYY-MM-DD>
    const match = /^occ_(.+)_(\d{4}-\d{2}-\d{2})$/.exec(occurrenceId);
    if (match) {
      const recId = match[1]!;
      const dateKey = match[2]!;
      const rec = db.recurringEvents.find((r) => r.id === recId);
      if (rec) {
        const occ: EventOccurrence = {
          id: occurrenceId,
          recurringEventId: rec.id,
          title: rec.title,
          category: rec.category,
          date: dateKey,
          startTime: rec.startTime,
          endTime: rec.endTime,
          location: rec.location,
          priestIds: [...rec.defaultPriestIds],
          status: rec.requiresConfirmation ? 'aguardando_confirmacao' : 'prevista',
          requiresConfirmation: rec.requiresConfirmation,
          notes: rec.notes,
          updatedAt: toBahiaIso(this.getNow(db)),
        };
        return { occurrence: occ, indexInDb: -1 };
      }
    }

    throw new MockApiError('NOT_FOUND', 'Atividade não encontrada.');
  }

  async confirmConfessionOccurrence(
    input: ConfirmConfessionInput
  ): Promise<{ occurrence: EventOccurrence; auditId: string }> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db);
    const nowIso = toBahiaIso(this.getNow(db));

    const { occurrence, indexInDb } = this.findOrMaterializeOccurrence(db, input.occurrenceId);
    const previous = indexInDb === -1 ? null : structuredClone(occurrence);

    let updated: EventOccurrence;
    let summary: string;

    if (input.decision === 'yes') {
      const priestPending = Boolean(input.priestPending);
      const priestIds = priestPending ? [] : (input.priestIds ?? []);
      updated = {
        ...occurrence,
        status: 'confirmada',
        priestIds,
        priestPending,
        startTime: input.startTime || occurrence.startTime,
        endTime: input.endTime || occurrence.endTime,
        notes: input.notes !== undefined ? input.notes : occurrence.notes,
        cancellationReason: undefined,
        isCustomOverride: true,
        confirmedAt: nowIso,
        confirmedByName: session.userName,
        updatedAt: nowIso,
      };
      summary = `Confirmou confissões do dia ${occurrence.date} (${updated.startTime}–${updated.endTime})`;
    } else if (input.decision === 'no') {
      updated = {
        ...occurrence,
        status: 'cancelada',
        priestIds: [],
        priestPending: false,
        cancellationReason:
          input.cancellationReason?.trim() || 'Não haverá atendimento de confissões nesta data.',
        isCustomOverride: true,
        updatedAt: nowIso,
      };
      summary = `Informou que não haverá confissões no dia ${occurrence.date}`;
    } else {
      updated = {
        ...occurrence,
        status: 'aguardando_confirmacao',
        isCustomOverride: true,
        notes: input.notes !== undefined ? input.notes : occurrence.notes,
        updatedAt: nowIso,
      };
      summary = `Manteve confissões do dia ${occurrence.date} como pendentes de confirmação`;
    }

    if (indexInDb === -1) {
      db.occurrences.push(updated);
    } else {
      db.occurrences[indexInDb] = updated;
    }

    const audit = this.recordAudit(
      db,
      session,
      'occurrence',
      updated.id,
      summary,
      previous,
      updated
    );

    this.repo.saveDatabase(db);
    return { occurrence: updated, auditId: audit.id };
  }

  async cancelOccurrence(occurrenceId: string, reason?: string): Promise<{ auditId: string }> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db);
    const nowIso = toBahiaIso(this.getNow(db));

    const { occurrence, indexInDb } = this.findOrMaterializeOccurrence(db, occurrenceId);
    const previous = indexInDb === -1 ? null : structuredClone(occurrence);

    const updated: EventOccurrence = {
      ...occurrence,
      status: 'cancelada',
      cancellationReason: reason?.trim() || 'Atividade cancelada pela secretaria.',
      isCustomOverride: true,
      updatedAt: nowIso,
    };

    if (indexInDb === -1) {
      db.occurrences.push(updated);
    } else {
      db.occurrences[indexInDb] = updated;
    }

    const audit = this.recordAudit(
      db,
      session,
      'occurrence',
      updated.id,
      `Cancelou "${updated.title}" do dia ${updated.date}`,
      previous,
      updated
    );

    this.repo.saveDatabase(db);
    return { auditId: audit.id };
  }

  async updateOccurrence(input: UpdateOccurrenceInput): Promise<{ auditId: string }> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db);
    const nowIso = toBahiaIso(this.getNow(db));

    const { occurrence, indexInDb } = this.findOrMaterializeOccurrence(db, input.occurrenceId);

    if (input.scope === 'single' || !occurrence.recurringEventId) {
      const previous = indexInDb === -1 ? null : structuredClone(occurrence);
      const updated: EventOccurrence = {
        ...occurrence,
        title: input.title?.trim() || occurrence.title,
        startTime: input.startTime || occurrence.startTime,
        endTime: input.endTime || occurrence.endTime,
        location: input.location?.trim() || occurrence.location,
        priestIds: input.priestIds ?? occurrence.priestIds,
        notes: input.notes !== undefined ? input.notes : occurrence.notes,
        isCustomOverride: true,
        updatedAt: nowIso,
      };

      if (indexInDb === -1) {
        db.occurrences.push(updated);
      } else {
        db.occurrences[indexInDb] = updated;
      }

      const audit = this.recordAudit(
        db,
        session,
        'occurrence',
        updated.id,
        `Alterou "${updated.title}" somente no dia ${updated.date}`,
        previous,
        updated
      );
      this.repo.saveDatabase(db);
      return { auditId: audit.id };
    }

    // Scope === 'future': preserve past history by closing old recurring rule the day before
    // and creating a new recurring rule starting on occurrence.date
    const oldRecIdx = db.recurringEvents.findIndex((r) => r.id === occurrence.recurringEventId);
    if (oldRecIdx === -1) {
      throw new MockApiError('NOT_FOUND', 'Programação recorrente não encontrada.');
    }

    const oldRec = db.recurringEvents[oldRecIdx]!;
    const previousSnapshot = {
      recurringEvents: structuredClone(db.recurringEvents),
      occurrences: structuredClone(db.occurrences),
    };

    const dayBefore = addDaysToDateKey(occurrence.date, -1);
    if (dayBefore < oldRec.effectiveFrom) {
      // Nothing in the past to preserve; update in place
      db.recurringEvents[oldRecIdx] = {
        ...oldRec,
        title: input.title?.trim() || oldRec.title,
        startTime: input.startTime || oldRec.startTime,
        endTime: input.endTime || oldRec.endTime,
        location: input.location?.trim() || oldRec.location,
        defaultPriestIds: input.priestIds ?? oldRec.defaultPriestIds,
        notes: input.notes !== undefined ? input.notes : oldRec.notes,
      };
    } else {
      // Freeze past rule up to dayBefore
      db.recurringEvents[oldRecIdx] = {
        ...oldRec,
        effectiveUntil: dayBefore,
      };
      // Create successor rule from occurrence.date onwards
      const nextRec: RecurringEvent = {
        ...oldRec,
        id: uid('rec'),
        title: input.title?.trim() || oldRec.title,
        startTime: input.startTime || oldRec.startTime,
        endTime: input.endTime || oldRec.endTime,
        location: input.location?.trim() || oldRec.location,
        defaultPriestIds: input.priestIds ?? oldRec.defaultPriestIds,
        notes: input.notes !== undefined ? input.notes : oldRec.notes,
        effectiveFrom: occurrence.date,
        effectiveUntil: undefined,
      };
      db.recurringEvents.push(nextRec);

      // Update any stored future non-cancelled occurrences for oldRec to match new time/title
      db.occurrences = db.occurrences.map((o) => {
        if (
          o.recurringEventId === oldRec.id &&
          o.date >= occurrence.date &&
          o.status !== 'cancelada'
        ) {
          return {
            ...o,
            recurringEventId: nextRec.id,
            id: buildRecurringOccurrenceId(nextRec.id, o.date),
            title: nextRec.title,
            startTime: nextRec.startTime,
            endTime: nextRec.endTime,
            location: nextRec.location,
            updatedAt: nowIso,
          };
        }
        return o;
      });
    }

    const audit = this.recordAudit(
      db,
      session,
      'recurring_event',
      oldRec.id,
      `Alterou "${input.title?.trim() || oldRec.title}" a partir de ${occurrence.date} e próximos dias`,
      previousSnapshot,
      { recurringEvents: db.recurringEvents, occurrences: db.occurrences }
    );

    this.repo.saveDatabase(db);
    return { auditId: audit.id };
  }

  async createRecurringEvent(input: CreateRecurringEventInput): Promise<{ event: RecurringEvent; auditId: string }> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db);

    if (!input.title.trim()) {
      throw new MockApiError('VALIDATION', 'Informe o nome da atividade.');
    }
    if (input.daysOfWeek.length === 0) {
      throw new MockApiError('VALIDATION', 'Escolha pelo menos um dia da semana.');
    }

    const todayKey = toBahiaDateKey(this.getNow(db));
    const event: RecurringEvent = {
      id: uid('rec'),
      title: input.title.trim(),
      category: input.category,
      daysOfWeek: [...input.daysOfWeek].sort((a, b) => a - b),
      startTime: input.startTime,
      endTime: input.endTime,
      location: input.location.trim() || 'Nave Principal da Catedral',
      defaultPriestIds: input.defaultPriestIds,
      requiresConfirmation: input.requiresConfirmation,
      notes: input.notes?.trim() || undefined,
      active: true,
      effectiveFrom: todayKey,
    };

    db.recurringEvents.push(event);
    const audit = this.recordAudit(
      db,
      session,
      'recurring_event',
      event.id,
      `Cadastrou horário habitual: ${event.title}`,
      null,
      event
    );
    this.repo.saveDatabase(db);
    return { event, auditId: audit.id };
  }

  /**
   * Cadastra uma atividade avulsa (só naquele dia), por exemplo a Missa de Finados
   * às 10h na Comunidade São Cristóvão. Como foi registrada por uma pessoa da
   * secretaria, já aparece para os fiéis como confirmada.
   */
  async createSingleOccurrence(
    input: CreateSingleOccurrenceInput
  ): Promise<{ occurrence: EventOccurrence; auditId: string }> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db);
    const now = this.getNow(db);
    const nowIso = toBahiaIso(now);
    const todayKey = toBahiaDateKey(now);

    const title = input.title.trim();
    const location = input.location.trim();
    if (!title) throw new MockApiError('VALIDATION', 'Informe o nome da atividade.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
      throw new MockApiError('VALIDATION', 'Escolha o dia da atividade.');
    }
    if (input.date < todayKey) {
      throw new MockApiError('VALIDATION', 'Escolha hoje ou um dia futuro.');
    }
    if (!/^\d{2}:\d{2}$/.test(input.startTime) || !/^\d{2}:\d{2}$/.test(input.endTime)) {
      throw new MockApiError('VALIDATION', 'Informe o horário de início e de término.');
    }
    if (input.startTime >= input.endTime) {
      throw new MockApiError('VALIDATION', 'O horário de início precisa ser antes do término.');
    }
    if (!location) throw new MockApiError('VALIDATION', 'Informe o local da atividade.');

    const activePriestIds = new Set(db.priests.filter((p) => p.active).map((p) => p.id));
    const priestIds = (input.priestIds ?? []).filter((id) => activePriestIds.has(id));

    const occurrence: EventOccurrence = {
      id: uid('occ_avulsa'),
      title,
      category: input.category,
      date: input.date,
      startTime: input.startTime,
      endTime: input.endTime,
      location,
      priestIds,
      status: 'confirmada',
      requiresConfirmation: false,
      notes: input.notes?.trim() || undefined,
      isCustomOverride: true,
      confirmedAt: nowIso,
      confirmedByName: session.userName,
      updatedAt: nowIso,
    };

    db.occurrences.push(occurrence);
    const audit = this.recordAudit(
      db,
      session,
      'occurrence',
      occurrence.id,
      `Cadastrou "${occurrence.title}" no dia ${occurrence.date} às ${occurrence.startTime} (${occurrence.location})`,
      null,
      occurrence
    );
    this.repo.saveDatabase(db);
    return { occurrence, auditId: audit.id };
  }

  /** Locais já usados pela igreja, para sugerir ao cadastrar uma atividade. */
  async getKnownLocations(): Promise<string[]> {
    await this.simulateNetwork(false);
    const db = this.repo.loadDatabase();
    this.requireSession(db);
    const names = [
      ...(db.settings.locations ?? []).map((l) => l.name),
      ...db.recurringEvents.map((r) => r.location),
      ...db.occurrences.map((o) => o.location),
    ]
      .map((n) => n.trim())
      .filter(Boolean);
    return Array.from(new Set(names)).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }

  async toggleRecurringEventActive(id: string): Promise<{ auditId: string }> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db);
    const idx = db.recurringEvents.findIndex((r) => r.id === id);
    if (idx === -1) throw new MockApiError('NOT_FOUND', 'Programação não encontrada.');

    const previous = structuredClone(db.recurringEvents[idx]!);
    const updated = { ...previous, active: !previous.active };
    db.recurringEvents[idx] = updated;

    const audit = this.recordAudit(
      db,
      session,
      'recurring_event',
      id,
      updated.active
        ? `Reativou a programação "${updated.title}"`
        : `Pausou a programação "${updated.title}"`,
      previous,
      updated
    );
    this.repo.saveDatabase(db);
    return { auditId: audit.id };
  }

  async savePriest(input: SavePriestInput): Promise<{ priest: Priest; auditId: string }> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db);

    if (!input.name.trim()) {
      throw new MockApiError('VALIDATION', 'Informe o nome do sacerdote.');
    }

    if (input.id) {
      const idx = db.priests.findIndex((p) => p.id === input.id);
      if (idx === -1) throw new MockApiError('NOT_FOUND', 'Sacerdote não encontrado.');
      const previous = structuredClone(db.priests[idx]!);
      const updated: Priest = {
        ...previous,
        title: input.title,
        name: input.name.trim(),
        photoUrl: input.photoUrl?.trim() || undefined,
        initials: makeInitials(input.name),
        active: input.active,
      };
      db.priests[idx] = updated;
      const audit = this.recordAudit(
        db,
        session,
        'priest',
        updated.id,
        `Atualizou cadastro de ${updated.title} ${updated.name}`,
        previous,
        updated
      );
      this.repo.saveDatabase(db);
      return { priest: updated, auditId: audit.id };
    }

    const created: Priest = {
      id: uid('priest'),
      title: input.title,
      name: input.name.trim(),
      photoUrl: input.photoUrl?.trim() || undefined,
      initials: makeInitials(input.name),
      active: input.active,
    };
    db.priests.push(created);
    const audit = this.recordAudit(
      db,
      session,
      'priest',
      created.id,
      `Cadastrou sacerdote ${created.title} ${created.name}`,
      null,
      created
    );
    this.repo.saveDatabase(db);
    return { priest: created, auditId: audit.id };
  }

  async publishAnnouncement(
    input: SaveAnnouncementInput
  ): Promise<{ announcement: Announcement; auditId: string }> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db);
    const nowIso = toBahiaIso(this.getNow(db));

    if (!input.content.trim()) {
      throw new MockApiError('VALIDATION', 'Escreva o texto do aviso antes de publicar.');
    }

    const category: AnnouncementCategory =
      input.category ?? (input.important ? 'urgente' : 'comunidade');

    const version = {
      versionId: uid('ver'),
      title: input.title?.trim() || undefined,
      content: input.content.trim(),
      category,
      important: input.important,
      expiresAt: input.expiresAt || undefined,
      savedAt: nowIso,
      savedByName: session.userName,
    };

    const announcement: Announcement = {
      id: uid('ann'),
      title: version.title,
      content: version.content,
      category,
      important: input.important,
      publishedAt: nowIso,
      expiresAt: version.expiresAt,
      updatedAt: nowIso,
      authorName: session.userName,
      versions: [version],
    };

    db.announcements.unshift(announcement);

    const audit = this.recordAudit(
      db,
      session,
      'announcement',
      announcement.id,
      `Publicou aviso${announcement.title ? `: "${announcement.title}"` : ''}`,
      null,
      announcement
    );
    this.repo.saveDatabase(db);
    return { announcement, auditId: audit.id };
  }

  async updateAnnouncement(
    id: string,
    input: SaveAnnouncementInput
  ): Promise<{ announcement: Announcement; auditId: string }> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db);
    const nowIso = toBahiaIso(this.getNow(db));

    if (!input.content.trim()) {
      throw new MockApiError('VALIDATION', 'O texto do aviso não pode ficar vazio.');
    }

    const idx = db.announcements.findIndex((a) => a.id === id);
    if (idx === -1) throw new MockApiError('NOT_FOUND', 'Aviso não encontrado.');

    const previous = structuredClone(db.announcements[idx]!);
    const category: AnnouncementCategory =
      input.category ?? (input.important ? 'urgente' : previous.category);

    const nextVersion = {
      versionId: uid('ver'),
      title: input.title?.trim() || undefined,
      content: input.content.trim(),
      category,
      important: input.important,
      expiresAt: input.expiresAt || undefined,
      savedAt: nowIso,
      savedByName: session.userName,
    };

    const updated: Announcement = {
      ...previous,
      title: nextVersion.title,
      content: nextVersion.content,
      category,
      important: input.important,
      expiresAt: nextVersion.expiresAt,
      updatedAt: nowIso,
      versions: [...previous.versions, nextVersion],
    };

    db.announcements[idx] = updated;
    const audit = this.recordAudit(
      db,
      session,
      'announcement',
      updated.id,
      `Alterou o aviso${updated.title ? `: "${updated.title}"` : ''}`,
      previous,
      updated
    );
    this.repo.saveDatabase(db);
    return { announcement: updated, auditId: audit.id };
  }

  async archiveAnnouncement(id: string): Promise<{ auditId: string }> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db);
    const idx = db.announcements.findIndex((a) => a.id === id);
    if (idx === -1) throw new MockApiError('NOT_FOUND', 'Aviso não encontrado.');

    const previous = structuredClone(db.announcements[idx]!);
    const updated: Announcement = {
      ...previous,
      archived: true,
      updatedAt: toBahiaIso(this.getNow(db)),
    };
    db.announcements[idx] = updated;

    const audit = this.recordAudit(
      db,
      session,
      'announcement',
      id,
      `Removeu o aviso${updated.title ? `: "${updated.title}"` : ''} do mural`,
      previous,
      updated
    );
    this.repo.saveDatabase(db);
    return { auditId: audit.id };
  }

  async restoreAnnouncementVersion(
    announcementId: string,
    versionId: string
  ): Promise<{ announcement: Announcement; auditId: string }> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db, 'admin', true);
    const nowIso = toBahiaIso(this.getNow(db));

    const idx = db.announcements.findIndex((a) => a.id === announcementId);
    if (idx === -1) throw new MockApiError('NOT_FOUND', 'Aviso não encontrado.');

    const current = db.announcements[idx]!;
    const version = current.versions.find((v) => v.versionId === versionId);
    if (!version) throw new MockApiError('NOT_FOUND', 'Versão anterior não encontrada.');

    const previous = structuredClone(current);
    const restoredVersion = {
      ...version,
      versionId: uid('ver'),
      savedAt: nowIso,
      savedByName: `${session.userName} (restauração)`,
    };

    const updated: Announcement = {
      ...current,
      title: version.title,
      content: version.content,
      category: version.category,
      important: version.important,
      expiresAt: version.expiresAt,
      archived: false,
      updatedAt: nowIso,
      versions: [...current.versions, restoredVersion],
    };

    db.announcements[idx] = updated;
    const audit = this.recordAudit(
      db,
      session,
      'announcement',
      announcementId,
      `Restaurou versão anterior do aviso${updated.title ? `: "${updated.title}"` : ''}`,
      previous,
      updated
    );
    this.repo.saveDatabase(db);
    return { announcement: updated, auditId: audit.id };
  }

  async undoAuditLog(auditId: string): Promise<void> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db);

    const logIdx = db.auditLogs.findIndex((l) => l.id === auditId);
    if (logIdx === -1) throw new MockApiError('NOT_FOUND', 'Registro de histórico não encontrado.');
    const log = db.auditLogs[logIdx]!;
    if (log.undone) {
      throw new MockApiError('VALIDATION', 'Esta alteração já foi desfeita.');
    }

    switch (log.entityType) {
      case 'opening': {
        if (log.entityId === 'opening_status' || Array.isArray(log.previousValue)) {
          db.openingOverrides = (log.previousValue as OpeningOverride[]) ?? [];
        } else if (log.previousValue) {
          const prevSched = log.previousValue as OpeningSchedule;
          const idx = db.openingSchedules.findIndex((s) => s.id === prevSched.id);
          if (idx !== -1) db.openingSchedules[idx] = prevSched;
        }
        break;
      }
      case 'occurrence': {
        if (log.previousValue === null) {
          db.occurrences = db.occurrences.filter((o) => o.id !== log.entityId);
        } else {
          const prevOcc = log.previousValue as EventOccurrence;
          const idx = db.occurrences.findIndex((o) => o.id === prevOcc.id);
          if (idx === -1) db.occurrences.push(prevOcc);
          else db.occurrences[idx] = prevOcc;
        }
        break;
      }
      case 'announcement': {
        if (log.previousValue === null) {
          db.announcements = db.announcements.filter((a) => a.id !== log.entityId);
        } else {
          const prevAnn = log.previousValue as Announcement;
          const idx = db.announcements.findIndex((a) => a.id === prevAnn.id);
          if (idx === -1) db.announcements.unshift(prevAnn);
          else db.announcements[idx] = prevAnn;
        }
        break;
      }
      case 'priest': {
        if (log.previousValue === null) {
          db.priests = db.priests.filter((p) => p.id !== log.entityId);
        } else {
          const prevPriest = log.previousValue as Priest;
          const idx = db.priests.findIndex((p) => p.id === prevPriest.id);
          if (idx !== -1) db.priests[idx] = prevPriest;
        }
        break;
      }
      case 'recurring_event': {
        if (log.previousValue === null) {
          db.recurringEvents = db.recurringEvents.filter((r) => r.id !== log.entityId);
        } else if (
          typeof log.previousValue === 'object' &&
          log.previousValue !== null &&
          'recurringEvents' in log.previousValue
        ) {
          const snap = log.previousValue as {
            recurringEvents: RecurringEvent[];
            occurrences: EventOccurrence[];
          };
          db.recurringEvents = snap.recurringEvents;
          db.occurrences = snap.occurrences;
        } else {
          const prevRec = log.previousValue as RecurringEvent;
          const idx = db.recurringEvents.findIndex((r) => r.id === prevRec.id);
          if (idx !== -1) db.recurringEvents[idx] = prevRec;
        }
        break;
      }
      case 'settings': {
        if (log.previousValue) {
          db.settings = log.previousValue as Settings;
        }
        break;
      }
      default:
        throw new MockApiError('VALIDATION', 'Não é possível desfazer este tipo de registro automaticamente.');
    }

    db.auditLogs[logIdx] = { ...log, undone: true };
    this.recordAudit(
      db,
      session,
      log.entityType,
      log.entityId,
      `Desfez: ${log.summary}`,
      log.newValue,
      log.previousValue
    );
    this.repo.saveDatabase(db);
  }

  async updateSettings(patch: Partial<Settings>): Promise<{ auditId: string }> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db, 'admin', true);
    const previous = structuredClone(db.settings);
    db.settings = { ...db.settings, ...patch };

    const audit = this.recordAudit(
      db,
      session,
      'settings',
      'settings',
      'Atualizou informações institucionais da Catedral',
      previous,
      db.settings
    );
    this.repo.saveDatabase(db);
    return { auditId: audit.id };
  }

  async toggleUserActive(userId: string): Promise<{ auditId: string }> {
    await this.simulateNetwork(true);
    const db = this.repo.loadDatabase();
    const session = this.requireSession(db, 'admin', true);

    if (userId === session.userId) {
      throw new MockApiError('VALIDATION', 'Você não pode revogar o próprio acesso enquanto está conectado.');
    }

    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new MockApiError('NOT_FOUND', 'Usuário não encontrado.');

    const previous = structuredClone(db.users[idx]!);
    const updated: User = { ...previous, active: !previous.active };
    db.users[idx] = updated;

    const audit = this.recordAudit(
      db,
      session,
      'user',
      userId,
      updated.active ? `Reativou o acesso de ${updated.name}` : `Revogou o acesso de ${updated.name}`,
      previous,
      updated
    );
    this.repo.saveDatabase(db);
    return { auditId: audit.id };
  }

  // ==================== DEMO MODE TOOLS (ISOLATED) ====================

  async advanceDemoTime(deltaMs: number): Promise<{ nowIso: string }> {
    const db = this.repo.loadDatabase();
    db.demoClock = {
      ...db.demoClock,
      offsetMs: db.demoClock.offsetMs + deltaMs,
    };
    this.repo.saveDatabase(db);
    return { nowIso: toBahiaIso(this.getNow(db)) };
  }

  async resetDemoData(): Promise<{ nowIso: string }> {
    this.simulateFailure = false;
    const seeded = this.repo.resetDatabase(new Date());
    return { nowIso: toBahiaIso(getNowFromClock(seeded.demoClock)) };
  }

  async getCurrentNowIso(): Promise<string> {
    const db = this.repo.loadDatabase();
    return toBahiaIso(this.getNow(db));
  }
}

export const mockApi = new MockApiService();
