import type {
  Announcement,
  CathedralDatabase,
  DayOfWeek,
  EventOccurrence,
  OpeningSchedule,
  Priest,
  RecurringEvent,
  Settings,
  User,
} from './models';
import {
  addDaysToDateKey,
  getDayOfWeekFromDateKey,
  toBahiaDateKey,
  toBahiaIso,
} from './dateUtils';
import { buildRecurringOccurrenceId } from './rules';

export const SCHEMA_VERSION = 11;

/**
 * Generates realistic, clearly demonstrative seed data relative to the current date
 * so the demo never becomes stale.
 */
export function createSeedDatabase(now: Date = new Date()): CathedralDatabase {
  const todayKey = toBahiaDateKey(now);
  const dayAfterTomorrowKey = addDaysToDateKey(todayKey, 2);
  const effectiveFrom = addDaysToDateKey(todayKey, -30);

  const todayDow = getDayOfWeekFromDateKey(todayKey);

  // Confissões padrão: quarta (3), quinta (4) e sexta (5)
  const confessionDays: DayOfWeek[] = [3, 4, 5];

  // Adoração somente às quintas-feiras (4)
  const adorationDays: DayOfWeek[] = [4];

  const users: User[] = [
    {
      id: 'usr_secretaria',
      name: 'Maria de Lourdes',
      email: 'secretaria@catedral-demo.local',
      role: 'secretaria',
      active: true,
      passkeyEnrolled: true,
      lastAccessAt: toBahiaIso(new Date(now.getTime() - 2 * 60 * 60 * 1000)),
    },
    {
      id: 'usr_admin',
      name: 'Pe. José Raimundo',
      email: 'administracao@catedral-demo.local',
      role: 'admin',
      active: true,
      passkeyEnrolled: true,
      lastAccessAt: toBahiaIso(new Date(now.getTime() - 24 * 60 * 60 * 1000)),
    },
  ];

  const priests: Priest[] = [
    {
      id: 'priest_nemesio',
      title: 'Pe.',
      name: 'José Nemésio',
      initials: 'JN',
      active: true,
    },
    {
      id: 'priest_jose',
      title: 'Pe.',
      name: 'José Raimundo',
      initials: 'JR',
      active: true,
    },
  ];

  const openingSchedules: OpeningSchedule[] = [
    {
      id: 'sched_0',
      dayOfWeek: 0,
      intervals: [
        { start: '06:30', end: '12:00' },
        { start: '16:30', end: '21:00' },
      ],
      closedAllDay: false,
      note: 'Domingos — abertura para as Santas Missas e visitação.',
    },
    {
      id: 'sched_1',
      dayOfWeek: 1,
      intervals: [
        { start: '07:00', end: '12:30' },
        { start: '14:30', end: '20:00' },
      ],
      closedAllDay: false,
    },
    {
      id: 'sched_2',
      dayOfWeek: 2,
      intervals: [
        { start: '07:00', end: '12:30' },
        { start: '14:30', end: '20:00' },
      ],
      closedAllDay: false,
    },
    {
      id: 'sched_3',
      dayOfWeek: 3,
      intervals: [
        { start: '07:00', end: '12:30' },
        { start: '14:30', end: '20:00' },
      ],
      closedAllDay: false,
    },
    {
      id: 'sched_4',
      dayOfWeek: 4,
      intervals: [
        { start: '06:30', end: '12:30' },
        { start: '14:30', end: '20:30' },
      ],
      closedAllDay: false,
    },
    {
      id: 'sched_5',
      dayOfWeek: 5,
      intervals: [
        { start: '06:30', end: '12:30' },
        { start: '14:30', end: '20:00' },
      ],
      closedAllDay: false,
    },
    {
      id: 'sched_6',
      dayOfWeek: 6,
      intervals: [
        { start: '06:30', end: '12:00' },
        { start: '16:00', end: '20:30' },
      ],
      closedAllDay: false,
    },
  ];

  const recurringEvents: RecurringEvent[] = [
    {
      id: 'rec_missa_manha',
      title: 'Santa Missa da Manhã',
      category: 'missa',
      daysOfWeek: [4, 5, 6],
      startTime: '07:00',
      endTime: '08:00',
      location: 'Catedral (somente o Salão Paroquial)',
      defaultPriestIds: ['priest_jose'],
      requiresConfirmation: false,
      notes: 'Santa Missa matinal de quinta, sexta e sábado, celebrada na Catedral (somente o Salão Paroquial).',
      active: true,
      effectiveFrom,
    },
    {
      id: 'rec_missa_noite',
      title: 'Santa Missa',
      category: 'missa',
      daysOfWeek: [1, 2, 3, 4, 5, 6],
      startTime: '19:00',
      endTime: '20:00',
      location: 'Centro Cultural Lindinalva Cabral',
      defaultPriestIds: ['priest_nemesio'],
      requiresConfirmation: false,
      notes: 'Santa Missa diária às 19h, celebrada no Centro Cultural Lindinalva Cabral.',
      active: true,
      effectiveFrom,
    },
    {
      id: 'rec_missa_domingo_0730',
      title: 'Santa Missa Dominical',
      category: 'missa',
      daysOfWeek: [0],
      startTime: '07:30',
      endTime: '08:45',
      location: 'Centro Cultural Lindinalva Cabral',
      defaultPriestIds: ['priest_jose'],
      requiresConfirmation: false,
      notes: 'Primeira missa do domingo, no Centro Cultural Lindinalva Cabral.',
      active: true,
      effectiveFrom,
    },
    {
      id: 'rec_missa_domingo_1000',
      title: 'Santa Missa Dominical',
      category: 'missa',
      daysOfWeek: [0],
      startTime: '10:00',
      endTime: '11:15',
      location: 'Centro Cultural Lindinalva Cabral',
      defaultPriestIds: ['priest_nemesio'],
      requiresConfirmation: false,
      notes: 'Missa solene da comunidade, no Centro Cultural Lindinalva Cabral.',
      active: true,
      effectiveFrom,
    },
    {
      id: 'rec_missa_domingo_1700',
      title: 'Santa Missa Dominical',
      category: 'missa',
      daysOfWeek: [0],
      startTime: '17:00',
      endTime: '18:15',
      location: 'Centro Cultural Lindinalva Cabral',
      defaultPriestIds: ['priest_jose'],
      requiresConfirmation: false,
      notes: 'Missa da tarde de domingo, no Centro Cultural Lindinalva Cabral.',
      active: true,
      effectiveFrom,
    },
    {
      id: 'rec_missa_domingo_noite',
      title: 'Santa Missa Dominical',
      category: 'missa',
      daysOfWeek: [0],
      startTime: '19:00',
      endTime: '20:15',
      location: 'Centro Cultural Lindinalva Cabral',
      defaultPriestIds: ['priest_nemesio'],
      requiresConfirmation: false,
      notes: 'Missa da noite de domingo, no Centro Cultural Lindinalva Cabral.',
      active: true,
      effectiveFrom,
    },
    {
      id: 'rec_confissoes_manha',
      title: 'Atendimento de Confissões (Manhã)',
      category: 'confissao',
      daysOfWeek: confessionDays,
      startTime: '09:00',
      endTime: '11:00',
      location: 'Centro Cultural Lindinalva Cabral',
      defaultPriestIds: ['priest_nemesio'],
      requiresConfirmation: true,
      notes: 'Atendimento por ordem de chegada no Centro Cultural Lindinalva Cabral. Sujeito à confirmação da secretaria.',
      active: true,
      effectiveFrom,
    },
    {
      id: 'rec_confissoes',
      title: 'Atendimento de Confissões (Tarde)',
      category: 'confissao',
      daysOfWeek: confessionDays,
      startTime: '15:00',
      endTime: '17:00',
      location: 'Centro Cultural Lindinalva Cabral',
      defaultPriestIds: ['priest_nemesio'],
      requiresConfirmation: true,
      notes: 'Atendimento por ordem de chegada no Centro Cultural Lindinalva Cabral. Sujeito à confirmação da secretaria.',
      active: true,
      effectiveFrom,
    },
    {
      id: 'rec_adoracao',
      title: 'Adoração ao Santíssimo Sacramento',
      category: 'adoracao',
      daysOfWeek: adorationDays,
      startTime: '17:30',
      endTime: '18:45',
      location: 'Centro Cultural Lindinalva Cabral',
      defaultPriestIds: ['priest_jose'],
      requiresConfirmation: false,
      notes: 'Exposição e Bênção do Santíssimo antes da Santa Missa.',
      active: true,
      effectiveFrom,
    },
  ];

  // Specific occurrences to showcase confirmed and cancelled events
  // Confissões são geradas automaticamente somente nas quartas, quintas e sextas (9h-11h e 15h-17h)
  const occurrences: EventOccurrence[] = [
    // Today's evening mass confirmed by secretary
    {
      id: buildRecurringOccurrenceId(
        todayDow === 0 ? 'rec_missa_domingo_noite' : 'rec_missa_noite',
        todayKey
      ),
      recurringEventId: todayDow === 0 ? 'rec_missa_domingo_noite' : 'rec_missa_noite',
      title: todayDow === 0 ? 'Santa Missa Dominical' : 'Santa Missa',
      category: 'missa',
      date: todayKey,
      startTime: '19:00',
      endTime: todayDow === 0 ? '20:15' : '20:00',
      location: 'Centro Cultural Lindinalva Cabral',
      priestIds: ['priest_nemesio'],
      status: 'confirmada',
      requiresConfirmation: false,
      notes: 'Celebração confirmada pela secretaria.',
      confirmedAt: toBahiaIso(new Date(now.getTime() - 3 * 60 * 60 * 1000)),
      confirmedByName: 'Maria de Lourdes',
      updatedAt: toBahiaIso(new Date(now.getTime() - 3 * 60 * 60 * 1000)),
    },
    // A cancelled activity in 2 days to demonstrate cancellation display
    {
      id: `occ_novena_cancelada_${dayAfterTomorrowKey}`,
      title: 'Novena de Nossa Senhora de Fátima',
      category: 'novena',
      date: dayAfterTomorrowKey,
      startTime: '18:00',
      endTime: '18:45',
      location: 'Centro Cultural Lindinalva Cabral',
      priestIds: ['priest_jose'],
      status: 'cancelada',
      requiresConfirmation: false,
      cancellationReason: 'Transferida em razão da reunião do conselho pastoral diocesano.',
      notes: 'Retorna normalmente na próxima semana.',
      updatedAt: toBahiaIso(new Date(now.getTime() - 5 * 60 * 60 * 1000)),
    },
  ];

  const publishedYesterday = toBahiaIso(new Date(now.getTime() - 26 * 60 * 60 * 1000));
  const publishedToday = toBahiaIso(new Date(now.getTime() - 4 * 60 * 60 * 1000));
  const expiresInFiveDays = toBahiaIso(new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000));
  const expiresInTenDays = toBahiaIso(new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000));

  const announcements: Announcement[] = [
    {
      id: 'ann_urgente_1',
      title: 'Confissões no período de Natal',
      content:
        'Devido ao feriado de Natal, só teremos confissões no dia 24 pela manhã (das 9h às 11h), no Centro Cultural Lindinalva Cabral.',
      category: 'celebracoes',
      important: true,
      publishedAt: publishedToday,
      expiresAt: expiresInFiveDays,
      updatedAt: publishedToday,
      authorName: 'Maria de Lourdes',
      versions: [
        {
          versionId: 'ver_ann_urgente_1_v1',
          title: 'Confissões no período de Natal',
          content:
            'Devido ao feriado de Natal, só teremos confissões no dia 24 pela manhã (das 9h às 11h), no Centro Cultural Lindinalva Cabral.',
          category: 'celebracoes',
          important: true,
          expiresAt: expiresInFiveDays,
          savedAt: publishedToday,
          savedByName: 'Maria de Lourdes',
        },
      ],
    },
    {
      id: 'ann_pastoral_2',
      title: 'Santas Missas no Lindinalva e na Catedral',
      content:
        'Lembramos que as Santas Missas da noite (19h) e de domingo (7h30, 10h, 17h e 19h) acontecem no Centro Cultural Lindinalva Cabral. De quinta a sábado às 7h, a Santa Missa é na Catedral (somente o Salão Paroquial).',
      category: 'celebracoes',
      important: false,
      publishedAt: publishedYesterday,
      expiresAt: expiresInTenDays,
      updatedAt: publishedYesterday,
      authorName: 'Pe. José Raimundo',
      versions: [
        {
          versionId: 'ver_ann_pastoral_2_v1',
          title: 'Santas Missas no Lindinalva e na Catedral',
          content:
            'Lembramos que as Santas Missas da noite (19h) e de domingo (7h30, 10h, 17h e 19h) acontecem no Centro Cultural Lindinalva Cabral. De quinta a sábado às 7h, a Santa Missa é na Catedral (somente o Salão Paroquial).',
          category: 'celebracoes',
          important: false,
          expiresAt: expiresInTenDays,
          savedAt: publishedYesterday,
          savedByName: 'Pe. José Raimundo',
        },
      ],
    },
    {
      id: 'ann_comunidade_3',
      title: 'Atendimento da Secretaria Paroquial',
      content:
        'A Secretaria Paroquial atende na Catedral (somente o Salão Paroquial — Av. Getúlio Vargas, nº 614), de segunda a sexta das 8h às 12h e das 14h às 17h30, e aos sábados das 8h às 12h. Telefone: (75) 3281-1300.',
      category: 'funcionamento',
      important: false,
      publishedAt: publishedYesterday,
      updatedAt: publishedYesterday,
      authorName: 'Pe. José Raimundo',
      versions: [
        {
          versionId: 'ver_ann_comunidade_3_v1',
          title: 'Atendimento da Secretaria Paroquial',
          content:
            'A Secretaria Paroquial atende na Catedral (somente o Salão Paroquial — Av. Getúlio Vargas, nº 614), de segunda a sexta das 8h às 12h e das 14h às 17h30, e aos sábados das 8h às 12h. Telefone: (75) 3281-1300.',
          category: 'funcionamento',
          important: false,
          savedAt: publishedYesterday,
          savedByName: 'Pe. José Raimundo',
        },
      ],
    },
  ];

  const settings: Settings = {
    cathedralName: 'Catedral Nossa Senhora de Fátima',
    cityState: 'Paulo Afonso — BA',
    address: 'Av. Getúlio Vargas, nº 614 - Centro, Paulo Afonso - BA, 48601-000',
    culturalCenterAddress: 'Vila Poty, Paulo Afonso - BA, 48607-230',
    phone: '(75) 3281-1300',
    whatsapp: '557532811300',
    email: 'secretaria@catedralfatima-demo.org.br',
    secretaryHoursNote:
      'Segunda a sexta: das 8h às 12h e das 14h às 17h30 · Sábado: das 8h às 12h · Domingo: fechada (atendimento na Catedral — somente o Salão Paroquial).',
    mapsQuery: 'Av. Getulio Vargas 614 Centro Paulo Afonso BA 48601-000',
    culturalCenterMapsQuery: 'Centro de Cultura Lindinalva Cabral Vila Poty Paulo Afonso BA 48607-230',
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
    auditLogs: [
      {
        id: 'audit_init_1',
        entityType: 'occurrence',
        entityId: occurrences[0]!.id,
        summary: 'Confirmou a Santa Missa de hoje às 19h',
        previousValue: { status: 'prevista' },
        newValue: { status: 'confirmada', priestIds: ['priest_nemesio'] },
        timestamp: toBahiaIso(new Date(now.getTime() - 3 * 60 * 60 * 1000)),
        actorUserId: 'usr_secretaria',
        actorName: 'Maria de Lourdes',
      },
    ],
    settings,
    demoClock: {
      offsetMs: 0,
    },
  };
}
