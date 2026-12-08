import churchesJson from '../data/churches.mock.json';
import type {
  Announcement,
  AnnouncementCategory,
  CathedralDatabase,
  ChurchLocation,
  ChurchSummary,
  DayOfWeek,
  EventCategory,
  EventOccurrence,
  OpeningSchedule,
  Priest,
  PriestTitle,
  RecurringEvent,
  SecretaryScheduleLine,
  Settings,
  User,
  UserRole,
} from './models';
import {
  addDaysToDateKey,
  getDayOfWeekFromDateKey,
  toBahiaDateKey,
  toBahiaIso,
} from './dateUtils';
import { buildRecurringOccurrenceId } from './rules';

export const SCHEMA_VERSION = 12;

interface RawChurchTemplate {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  cityState: string;
  diocese?: string;
  phone: string;
  phoneNote?: string;
  whatsapp: string;
  email: string;
  secretaryHoursNote: string;
  secretaryScheduleLines: SecretaryScheduleLine[];
  locations: ChurchLocation[];
  users: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    active: boolean;
    passkeyEnrolled: boolean;
  }[];
  priests: {
    id: string;
    title: PriestTitle;
    name: string;
    initials: string;
    active: boolean;
  }[];
  openingSchedules: {
    id: string;
    dayOfWeek: DayOfWeek;
    intervals: { start: string; end: string }[];
    closedAllDay: boolean;
    note?: string;
  }[];
  recurringEvents: {
    id: string;
    title: string;
    category: EventCategory;
    daysOfWeek: DayOfWeek[];
    startTime: string;
    endTime: string;
    location: string;
    defaultPriestIds: string[];
    requiresConfirmation: boolean;
    notes?: string;
    active: boolean;
  }[];
  announcements: {
    id: string;
    title?: string;
    content: string;
    category: AnnouncementCategory;
    important: boolean;
    expiresInDays?: number;
    authorName: string;
  }[];
}

interface RawCatalog {
  version: number;
  city: string;
  defaultChurchId: string;
  churches: RawChurchTemplate[];
}

const catalog = churchesJson as unknown as RawCatalog;

export const DEFAULT_CHURCH_ID = catalog.defaultChurchId;

export function getAvailableChurches(): ChurchSummary[] {
  return catalog.churches.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    shortName: c.shortName,
    cityState: c.cityState,
    diocese: c.diocese,
  }));
}

/**
 * Generates realistic, relative-to-current-date seed data for any church in churches.mock.json.
 */
export function createSeedDatabase(
  now: Date = new Date(),
  churchId: string = DEFAULT_CHURCH_ID
): CathedralDatabase {
  const template =
    catalog.churches.find((c) => c.id === churchId) ?? catalog.churches[0]!;

  const todayKey = toBahiaDateKey(now);
  const dayAfterTomorrowKey = addDaysToDateKey(todayKey, 2);
  const effectiveFrom = addDaysToDateKey(todayKey, -30);
  const todayDow = getDayOfWeekFromDateKey(todayKey);

  const users: User[] = template.users.map((u, idx) => ({
    ...u,
    lastAccessAt: toBahiaIso(
      new Date(now.getTime() - (idx === 0 ? 2 : 24) * 60 * 60 * 1000)
    ),
  }));

  const priests: Priest[] = template.priests.map((p) => ({ ...p }));
  const openingSchedules: OpeningSchedule[] = template.openingSchedules.map((s) => ({
    ...s,
    intervals: s.intervals.map((iv) => ({ ...iv })),
  }));

  const recurringEvents: RecurringEvent[] = template.recurringEvents.map((r) => ({
    ...r,
    daysOfWeek: [...r.daysOfWeek],
    defaultPriestIds: [...r.defaultPriestIds],
    effectiveFrom,
  }));

  // Confirm today's evening mass (if scheduled today) to demonstrate confirmed state
  const occurrences: EventOccurrence[] = [];
  const todayEveningMass = recurringEvents.find(
    (r) =>
      r.category === 'missa' &&
      r.daysOfWeek.includes(todayDow) &&
      r.startTime >= '18:00'
  );

  if (todayEveningMass) {
    occurrences.push({
      id: buildRecurringOccurrenceId(todayEveningMass.id, todayKey),
      recurringEventId: todayEveningMass.id,
      title: todayEveningMass.title,
      category: 'missa',
      date: todayKey,
      startTime: todayEveningMass.startTime,
      endTime: todayEveningMass.endTime,
      location: todayEveningMass.location,
      priestIds: [...todayEveningMass.defaultPriestIds],
      status: 'confirmada',
      requiresConfirmation: false,
      notes: 'Celebração confirmada pela secretaria.',
      confirmedAt: toBahiaIso(new Date(now.getTime() - 3 * 60 * 60 * 1000)),
      confirmedByName: users[0]?.name ?? 'Secretaria',
      updatedAt: toBahiaIso(new Date(now.getTime() - 3 * 60 * 60 * 1000)),
    });
  }

  // Add one cancelled sample activity in 2 days for the default church to demonstrate cancellation
  if (template.id === DEFAULT_CHURCH_ID) {
    occurrences.push({
      id: `occ_novena_cancelada_${dayAfterTomorrowKey}`,
      title: 'Novena de Nossa Senhora de Fátima',
      category: 'novena',
      date: dayAfterTomorrowKey,
      startTime: '18:00',
      endTime: '18:45',
      location: template.locations[0]?.name ?? template.name,
      priestIds: priests[1] ? [priests[1].id] : [],
      status: 'cancelada',
      requiresConfirmation: false,
      cancellationReason: 'Transferida em razão da reunião do conselho pastoral diocesano.',
      notes: 'Retorna normalmente na próxima semana.',
      updatedAt: toBahiaIso(new Date(now.getTime() - 5 * 60 * 60 * 1000)),
    });
  }

  const publishedToday = toBahiaIso(new Date(now.getTime() - 4 * 60 * 60 * 1000));
  const publishedYesterday = toBahiaIso(new Date(now.getTime() - 26 * 60 * 60 * 1000));

  const announcements: Announcement[] = template.announcements.map((a, idx) => {
    const pubAt = idx === 0 ? publishedToday : publishedYesterday;
    const expAt = a.expiresInDays
      ? toBahiaIso(new Date(now.getTime() + a.expiresInDays * 24 * 60 * 60 * 1000))
      : undefined;

    return {
      id: a.id,
      title: a.title,
      content: a.content,
      category: a.category,
      important: a.important,
      publishedAt: pubAt,
      expiresAt: expAt,
      updatedAt: pubAt,
      authorName: a.authorName,
      versions: [
        {
          versionId: `ver_${a.id}_v1`,
          title: a.title,
          content: a.content,
          category: a.category,
          important: a.important,
          expiresAt: expAt,
          savedAt: pubAt,
          savedByName: a.authorName,
        },
      ],
    };
  });

  const secretaryLocation =
    template.locations.find((l) => l.isSecretaryLocation) ?? template.locations[0];
  const primaryLocation =
    template.locations.find((l) => l.isPrimary) ?? template.locations[0];

  const settings: Settings = {
    churchId: template.id,
    cathedralName: template.name,
    shortName: template.shortName,
    cityState: template.cityState,
    diocese: template.diocese,
    address: secretaryLocation?.address ?? '',
    culturalCenterAddress:
      primaryLocation && primaryLocation.id !== secretaryLocation?.id
        ? primaryLocation.address
        : undefined,
    phone: template.phone,
    phoneNote: template.phoneNote,
    whatsapp: template.whatsapp,
    email: template.email,
    secretaryHoursNote: template.secretaryHoursNote,
    secretaryScheduleLines: template.secretaryScheduleLines.map((l) => ({ ...l })),
    locations: template.locations.map((l) => ({ ...l })),
    mapsQuery: secretaryLocation?.mapsQuery ?? template.name,
    culturalCenterMapsQuery:
      primaryLocation && primaryLocation.id !== secretaryLocation?.id
        ? primaryLocation.mapsQuery
        : undefined,
    demoNoticeText:
      'Versão de demonstração — horários e avisos sujeitos a confirmação da secretaria.',
  };

  return {
    schemaVersion: SCHEMA_VERSION,
    users,
    priests,
    openingSchedules,
    openingOverrides: [],
    recurringEvents,
    occurrences,
    announcements,
    auditLogs: todayEveningMass
      ? [
          {
            id: 'audit_init_1',
            entityType: 'occurrence',
            entityId: occurrences[0]!.id,
            summary: `Confirmou a ${todayEveningMass.title} de hoje às ${todayEveningMass.startTime}`,
            previousValue: { status: 'prevista' },
            newValue: { status: 'confirmada', priestIds: todayEveningMass.defaultPriestIds },
            timestamp: toBahiaIso(new Date(now.getTime() - 3 * 60 * 60 * 1000)),
            actorUserId: users[0]?.id ?? 'usr_secretaria',
            actorName: users[0]?.name ?? 'Secretaria',
          },
        ]
      : [],
    settings,
    demoClock: {
      offsetMs: 0,
    },
  };
}
