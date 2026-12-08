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

export const SCHEMA_VERSION = 3;

/**
 * Generates realistic, clearly demonstrative seed data relative to the current date
 * so the demo never becomes stale.
 */
export function createSeedDatabase(now: Date = new Date()): CathedralDatabase {
  const todayKey = toBahiaDateKey(now);
  const tomorrowKey = addDaysToDateKey(todayKey, 1);
  const dayAfterTomorrowKey = addDaysToDateKey(todayKey, 2);
  const inThreeDaysKey = addDaysToDateKey(todayKey, 3);
  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  const effectiveFrom = addDaysToDateKey(todayKey, -30);

  const todayDow = getDayOfWeekFromDateKey(todayKey);
  const inThreeDaysDow = getDayOfWeekFromDateKey(inThreeDaysKey);

  // Confissões padrão: quarta (3), quinta (4) e sexta (5)
  const confessionDays: DayOfWeek[] = [3, 4, 5];

  // Ensure adoration occurs on Thursday and also within the next 3 days
  const adorationDaysSet = new Set<DayOfWeek>([4, inThreeDaysDow]);
  const adorationDays = Array.from(adorationDaysSet).sort((a, b) => a - b);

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
      name: 'Pe. Antônio Carlos',
      email: 'administracao@catedral-demo.local',
      role: 'admin',
      active: true,
      passkeyEnrolled: true,
      lastAccessAt: toBahiaIso(new Date(now.getTime() - 24 * 60 * 60 * 1000)),
    },
  ];

  const priests: Priest[] = [
    {
      id: 'priest_antonio',
      title: 'Pe.',
      name: 'Antônio Carlos Souza',
      initials: 'AC',
      active: true,
    },
    {
      id: 'priest_jose',
      title: 'Pe.',
      name: 'José Roberto Lima',
      initials: 'JR',
      active: true,
    },
    {
      id: 'priest_francisco',
      title: 'Mons.',
      name: 'Francisco de Assis Moura',
      initials: 'FA',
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
      location: 'Salão Paroquial (na Catedral)',
      defaultPriestIds: ['priest_jose'],
      requiresConfirmation: false,
      notes: 'Santa Missa matinal de quinta, sexta e sábado, celebrada no Salão Paroquial.',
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
      location: 'Catedral (Centro de Cultura)',
      defaultPriestIds: ['priest_antonio'],
      requiresConfirmation: false,
      notes: 'Santa Missa diária às 19h, celebrada no Centro de Cultura.',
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
      location: 'Catedral (Centro de Cultura)',
      defaultPriestIds: ['priest_francisco'],
      requiresConfirmation: false,
      notes: 'Primeira missa do domingo, no Centro de Cultura.',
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
      location: 'Catedral (Centro de Cultura)',
      defaultPriestIds: ['priest_antonio'],
      requiresConfirmation: false,
      notes: 'Missa solene da comunidade, no Centro de Cultura.',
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
      location: 'Catedral (Centro de Cultura)',
      defaultPriestIds: ['priest_jose'],
      requiresConfirmation: false,
      notes: 'Missa da tarde de domingo, no Centro de Cultura.',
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
      location: 'Catedral (Centro de Cultura)',
      defaultPriestIds: ['priest_antonio'],
      requiresConfirmation: false,
      notes: 'Missa da noite de domingo, no Centro de Cultura.',
      active: true,
      effectiveFrom,
    },
    {
      id: 'rec_oracao_meio_dia',
      title: 'Oração do Meio-Dia (Ângelus e Terço)',
      category: 'oracao',
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      startTime: '12:00',
      endTime: '12:30',
      location: 'Capela do Santíssimo',
      defaultPriestIds: [],
      requiresConfirmation: false,
      notes: 'Momento diário de oração aberto a todos os fiéis.',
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
      location: 'Confessionários laterais',
      defaultPriestIds: [],
      requiresConfirmation: true,
      notes: 'Atendimento por ordem de chegada. Sujeito à confirmação da secretaria.',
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
      location: 'Confessionários laterais',
      defaultPriestIds: [],
      requiresConfirmation: true,
      notes: 'Atendimento por ordem de chegada. Sujeito à confirmação da secretaria.',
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
      location: 'Altar-Mor da Catedral',
      defaultPriestIds: ['priest_jose'],
      requiresConfirmation: false,
      notes: 'Exposição e Bênção do Santíssimo antes da Santa Missa.',
      active: true,
      effectiveFrom,
    },
  ];

  // Specific occurrences to showcase confirmed, cancelled, awaiting confirmation, and tomorrow's pending confession
  const occurrences: EventOccurrence[] = [
    // Tomorrow's confession explicitly awaiting confirmation (Cenário A & F)
    {
      id: buildRecurringOccurrenceId('rec_confissoes', tomorrowKey),
      recurringEventId: 'rec_confissoes',
      title: 'Atendimento de Confissões',
      category: 'confissao',
      date: tomorrowKey,
      startTime: '15:00',
      endTime: '17:00',
      location: 'Confessionários laterais',
      priestIds: [],
      status: 'aguardando_confirmacao',
      requiresConfirmation: true,
      notes: 'Atendimento por ordem de chegada. Aguardando confirmação dos padres disponíveis.',
      updatedAt: toBahiaIso(now),
    },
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
      location: 'Catedral (Centro de Cultura)',
      priestIds: ['priest_antonio'],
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
      location: 'Nave Principal da Catedral',
      priestIds: ['priest_francisco'],
      status: 'cancelada',
      requiresConfirmation: false,
      cancellationReason: 'Transferida em razão da reunião do conselho pastoral diocesano.',
      notes: 'Retorna normalmente na próxima semana.',
      updatedAt: toBahiaIso(new Date(now.getTime() - 5 * 60 * 60 * 1000)),
    },
    // Yesterday's unconfirmed confession (ended without confirmation)
    {
      id: `occ_conf_ontem_${yesterdayKey}`,
      title: 'Atendimento de Confissões',
      category: 'confissao',
      date: yesterdayKey,
      startTime: '15:00',
      endTime: '17:00',
      location: 'Confessionários laterais',
      priestIds: [],
      status: 'aguardando_confirmacao',
      requiresConfirmation: true,
      notes: 'Horário previsto sem confirmação registrada.',
      updatedAt: `${yesterdayKey}T08:00:00-03:00`,
    },
  ];

  const publishedYesterday = toBahiaIso(new Date(now.getTime() - 26 * 60 * 60 * 1000));
  const publishedToday = toBahiaIso(new Date(now.getTime() - 4 * 60 * 60 * 1000));
  const expiresInFiveDays = toBahiaIso(new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000));
  const expiresInTenDays = toBahiaIso(new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000));

  const announcements: Announcement[] = [
    {
      id: 'ann_urgente_1',
      title: 'Acesso lateral durante limpeza do adro',
      content:
        'Durante a manhã de amanhã, a entrada principal passará por lavagem. Os fiéis podem entrar normalmente pela porta lateral próxima à Capela do Santíssimo.',
      category: 'funcionamento',
      important: true,
      publishedAt: publishedToday,
      expiresAt: expiresInFiveDays,
      updatedAt: publishedToday,
      authorName: 'Maria de Lourdes',
      versions: [
        {
          versionId: 'ver_ann_urgente_1_v1',
          title: 'Acesso lateral durante limpeza do adro',
          content:
            'Durante a manhã de amanhã, a entrada principal passará por lavagem. Os fiéis podem entrar normalmente pela porta lateral próxima à Capela do Santíssimo.',
          category: 'funcionamento',
          important: true,
          expiresAt: expiresInFiveDays,
          savedAt: publishedToday,
          savedByName: 'Maria de Lourdes',
        },
      ],
    },
    {
      id: 'ann_pastoral_2',
      title: 'Inscrições abertas para a Catequese',
      content:
        'A secretaria paroquial está recebendo inscrições para novas turmas de Catequese infantil e de adultos. Traga documento de identificação e comprovante de batismo, se possuir.',
      category: 'pastoral',
      important: false,
      publishedAt: publishedYesterday,
      expiresAt: expiresInTenDays,
      updatedAt: publishedYesterday,
      authorName: 'Maria de Lourdes',
      versions: [
        {
          versionId: 'ver_ann_pastoral_2_v1',
          title: 'Inscrições abertas para a Catequese',
          content:
            'A secretaria paroquial está recebendo inscrições para novas turmas de Catequese infantil e de adultos. Traga documento de identificação e comprovante de batismo, se possuir.',
          category: 'pastoral',
          important: false,
          expiresAt: expiresInTenDays,
          savedAt: publishedYesterday,
          savedByName: 'Maria de Lourdes',
        },
      ],
    },
    {
      id: 'ann_comunidade_3',
      title: 'Doação de alimentos para a Pastoral Social',
      content:
        'Neste mês, estamos arrecadando feijão, arroz e leite em pó para as famílias assistidas pela comunidade. As doações podem ser deixadas no cesto próximo ao altar lateral.',
      category: 'comunidade',
      important: false,
      publishedAt: publishedYesterday,
      updatedAt: publishedYesterday,
      authorName: 'Pe. Antônio Carlos',
      versions: [
        {
          versionId: 'ver_ann_comunidade_3_v1',
          title: 'Doação de alimentos para a Pastoral Social',
          content:
            'Neste mês, estamos arrecadando feijão, arroz e leite em pó para as famílias assistidas pela comunidade. As doações podem ser deixadas no cesto próximo ao altar lateral.',
          category: 'comunidade',
          important: false,
          savedAt: publishedYesterday,
          savedByName: 'Pe. Antônio Carlos',
        },
      ],
    },
  ];

  const settings: Settings = {
    cathedralName: 'Catedral Nossa Senhora de Fátima',
    cityState: 'Paulo Afonso — BA',
    address: 'Praça da Catedral, s/n — Centro, Paulo Afonso - BA, CEP 48601-000',
    phone: '(75) 3281-0000 (demonstrativo)',
    whatsapp: '5575999990000',
    email: 'secretaria@catedralfatima-demo.org.br',
    secretaryHoursNote:
      'Segunda a sexta: das 8h às 12h e das 14h às 17h30 · Sábado: das 8h às 12h · Domingo: fechada (atendimento no Salão Paroquial, na Catedral).',
    mapsQuery: 'Catedral Nossa Senhora de Fatima Paulo Afonso BA',
    demoNoticeText:
      'Ambiente demonstrativo — horários, telefones e sacerdotes exibidos são fictícios para apresentação.',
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
        entityId: occurrences[1]!.id,
        summary: 'Confirmou a Santa Missa de hoje às 19h',
        previousValue: { status: 'prevista' },
        newValue: { status: 'confirmada', priestIds: ['priest_antonio'] },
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
