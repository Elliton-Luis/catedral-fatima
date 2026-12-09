import type { UsualScheduleGroup } from './usualSchedule';

export type UserRole = 'secretaria' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  passkeyEnrolled: boolean;
  lastAccessAt?: string;
}

export type PriestTitle = 'Pe.' | 'Mons.' | 'Dom' | 'Frei' | 'Diác.';

export interface Priest {
  id: string;
  title: PriestTitle;
  name: string;
  photoUrl?: string;
  initials: string;
  active: boolean;
}

/** 0 = Domingo, 1 = Segunda ... 6 = Sábado */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface TimeInterval {
  start: string; // HH:mm
  end: string; // HH:mm
}

export interface OpeningSchedule {
  id: string;
  dayOfWeek: DayOfWeek;
  intervals: TimeInterval[];
  closedAllDay: boolean;
  note?: string;
}

export type OpeningOverrideKind =
  | 'confirmed_open'
  | 'confirmed_closed'
  | 'exceptional_closed'
  | 'follow_schedule';

export interface OpeningOverride {
  id: string;
  kind: OpeningOverrideKind;
  startsAt: string; // ISO string in America/Bahia (-03:00)
  expiresAt?: string; // ISO string; undefined means until end of current interval/day
  reason?: string;
  updatedAt: string;
  updatedByUserId: string;
  updatedByName: string;
}

export type ComputedOpeningStatus =
  | 'aberta_confirmada'
  | 'fechada_confirmada'
  | 'abertura_prevista'
  | 'fechamento_previsto'
  | 'horario_nao_confirmado'
  | 'fechada_excepcionalmente';

export interface OpeningStatusSummary {
  status: ComputedOpeningStatus;
  isOpen: boolean;
  isHumanConfirmed: boolean;
  label: string;
  description: string;
  reason?: string;
  closesAtLabel?: string;
  opensAtLabel?: string;
  lastConfirmedAt?: string;
  lastConfirmedBy?: string;
  nextChangeLabel?: string;
  activeOverride?: OpeningOverride;
}

export type EventCategory =
  | 'missa'
  | 'missa_extraordinaria'
  | 'confissao'
  | 'adoracao'
  | 'oracao'
  | 'novena'
  | 'festividade'
  | 'outra';

export interface RecurringEvent {
  id: string;
  title: string;
  category: EventCategory;
  daysOfWeek: DayOfWeek[];
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location: string;
  defaultPriestIds: string[];
  requiresConfirmation: boolean;
  notes?: string;
  active: boolean;
  effectiveFrom: string; // YYYY-MM-DD
  effectiveUntil?: string; // YYYY-MM-DD
}

export type OccurrenceStatus =
  | 'prevista'
  | 'aguardando_confirmacao'
  | 'confirmada'
  | 'cancelada'
  | 'encerrada';

export interface EventOccurrence {
  id: string;
  recurringEventId?: string;
  title: string;
  category: EventCategory;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location: string;
  priestIds: string[];
  priestPending?: boolean;
  status: Exclude<OccurrenceStatus, 'encerrada'>;
  requiresConfirmation: boolean;
  notes?: string;
  cancellationReason?: string;
  isCustomOverride?: boolean;
  confirmedAt?: string;
  confirmedByName?: string;
  updatedAt: string;
}

export interface ComputedOccurrence extends EventOccurrence {
  effectiveStatus: OccurrenceStatus;
  wasConfirmedBeforeEnding: boolean;
  isPendingAction: boolean;
  isToday: boolean;
  isTomorrow: boolean;
}

export type AnnouncementCategory =
  | 'urgente'
  | 'celebracoes'
  | 'pastoral'
  | 'comunidade'
  | 'funcionamento';

export interface AnnouncementVersion {
  versionId: string;
  title?: string;
  content: string;
  category: AnnouncementCategory;
  important: boolean;
  expiresAt?: string;
  savedAt: string;
  savedByName: string;
}

export interface Announcement {
  id: string;
  title?: string;
  content: string;
  category: AnnouncementCategory;
  important: boolean;
  publishedAt: string;
  expiresAt?: string; // ISO string
  updatedAt: string;
  authorName: string;
  versions: AnnouncementVersion[];
  archived?: boolean;
}

export type AuditEntityType =
  | 'opening'
  | 'occurrence'
  | 'recurring_event'
  | 'announcement'
  | 'priest'
  | 'settings'
  | 'user'
  | 'system';

export interface AuditLog {
  id: string;
  entityType: AuditEntityType;
  entityId: string;
  summary: string;
  previousValue: unknown;
  newValue: unknown;
  timestamp: string;
  actorUserId: string;
  actorName: string;
  undone?: boolean;
}

export interface ChurchLocation {
  id: string;
  name: string;
  address: string;
  mapsQuery: string;
  summary?: string;
  isPrimary?: boolean;
  isSecretaryLocation?: boolean;
}

export interface SecretaryScheduleLine {
  label: string;
  hours: string;
}

export interface ChurchSummary {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  cityState: string;
  diocese?: string;
}

export interface Settings {
  churchId?: string;
  cathedralName: string;
  shortName?: string;
  cityState: string;
  diocese?: string;
  address: string;
  culturalCenterAddress?: string;
  phone: string;
  phoneNote?: string;
  whatsapp: string;
  email: string;
  secretaryHoursNote: string;
  secretaryScheduleLines?: SecretaryScheduleLine[];
  locations?: ChurchLocation[];
  mapsQuery: string;
  culturalCenterMapsQuery?: string;
  demoNoticeText: string;
}

export interface Session {
  token: string;
  userId: string;
  userName: string;
  role: UserRole;
  createdAt: string;
  expiresAt: string;
  lastReauthenticatedAt: string;
  authMethod: 'passkey_demo' | 'quick_demo';
}

export interface DemoClock {
  offsetMs: number;
  baseIso?: string;
}

export interface AdminReminder {
  id: string;
  occurrenceId: string;
  timing: 'vespera_9h' | 'dia_8h';
  title: string;
  description: string;
  occurrence: ComputedOccurrence;
}

export interface CathedralDatabase {
  schemaVersion: number;
  users: User[];
  priests: Priest[];
  openingSchedules: OpeningSchedule[];
  openingOverrides: OpeningOverride[];
  recurringEvents: RecurringEvent[];
  occurrences: EventOccurrence[];
  announcements: Announcement[];
  auditLogs: AuditLog[];
  settings: Settings;
  demoClock: DemoClock;
}

export interface PublicOverview {
  nowIso: string;
  openingStatus: OpeningStatusSummary;
  urgentAnnouncements: Announcement[];
  recentAnnouncements: Announcement[];
  nextMass: ComputedOccurrence | null;
  nextConfession: ComputedOccurrence | null;
  nextActivity: ComputedOccurrence | null;
  todayOccurrences: ComputedOccurrence[];
  priests: Priest[];
  settings: Settings;
  openingSchedules: OpeningSchedule[];
  usualSchedule: UsualScheduleGroup[];
}

export interface AdminDashboardData {
  nowIso: string;
  openingStatus: OpeningStatusSummary;
  pendingConfirmations: ComputedOccurrence[];
  reminders: AdminReminder[];
  todayOccurrences: ComputedOccurrence[];
  activeAnnouncementsCount: number;
  priests: Priest[];
  settings: Settings;
}

/**
 * Contrato preparado para futura integração real com WebAuthn / Passkeys.
 * No MVP demonstrativo não há coleta nem armazenamento de dados biométricos reais.
 */
export interface PasskeyAuthProviderContract {
  isSupported(): Promise<boolean>;
  beginAuthentication(userHint?: string): Promise<{ challengeId: string; rpId: string }>;
  completeAuthentication(challengeId: string, preferredRole?: UserRole): Promise<Session>;
  reauthenticate(sessionToken: string): Promise<Session>;
}

export interface ApiErrorShape {
  code: 'UNAUTHORIZED' | 'FORBIDDEN' | 'REAUTH_REQUIRED' | 'VALIDATION' | 'NOT_FOUND' | 'OFFLINE' | 'NETWORK_SIMULATED';
  message: string;
}
