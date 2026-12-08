import { describe, expect, it } from 'vitest';
import {
  addDaysToDateKey,
  fromBahiaDateTime,
  getDayOfWeekFromDateKey,
  toBahiaDateKey,
} from '../../src/domain/dateUtils';
import {
  computeOccurrence,
  computeOpeningStatus,
  getActiveAnnouncements,
  getAdminReminders,
  getComputedOccurrencesInRange,
  getPendingConfirmations,
  materializeOccurrences,
} from '../../src/domain/rules';
import type {
  Announcement,
  EventOccurrence,
  OpeningOverride,
  OpeningSchedule,
  RecurringEvent,
} from '../../src/domain/models';

describe('Date utilities — viradas de mês, ano e fuso America/Bahia', () => {
  it('lida corretamente com virada de mês e ano', () => {
    expect(addDaysToDateKey('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDaysToDateKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToDateKey('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDaysToDateKey('2028-02-28', 1)).toBe('2028-02-29'); // ano bissexto
  });

  it('calcula dia da semana consistente no fuso de Salvador/Bahia', () => {
    // 2026-12-31 é quinta-feira (4), 2027-01-01 é sexta-feira (5)
    expect(getDayOfWeekFromDateKey('2026-12-31')).toBe(4);
    expect(getDayOfWeekFromDateKey('2027-01-01')).toBe(5);
    const instant = fromBahiaDateTime('2026-12-31', '23:30');
    expect(toBahiaDateKey(instant)).toBe('2026-12-31');
  });
});

describe('Funcionamento da Catedral — separação entre previsão automática e confirmação humana', () => {
  const schedules: OpeningSchedule[] = [
    {
      id: 's_4',
      dayOfWeek: 4, // quinta
      intervals: [
        { start: '07:00', end: '12:30' },
        { start: '14:30', end: '20:00' },
      ],
      closedAllDay: false,
    },
  ];

  it('nunca apresenta previsão automática como confirmação humana', () => {
    const now = fromBahiaDateTime('2026-12-31', '10:00');
    const summary = computeOpeningStatus(schedules, [], now);
    expect(summary.status).toBe('abertura_prevista');
    expect(summary.isOpen).toBe(true);
    expect(summary.isHumanConfirmed).toBe(false);
  });

  it('aplica fechamento excepcional e retorna ao horário habitual após expiração', () => {
    const override: OpeningOverride = {
      id: 'ov_1',
      kind: 'exceptional_closed',
      startsAt: '2026-12-31T09:00:00-03:00',
      expiresAt: '2026-12-31T12:00:00-03:00',
      reason: 'Manutenção elétrica',
      updatedAt: '2026-12-31T09:00:00-03:00',
      updatedByUserId: 'usr_1',
      updatedByName: 'Maria',
    };

    const during = computeOpeningStatus(
      schedules,
      [override],
      fromBahiaDateTime('2026-12-31', '10:30')
    );
    expect(during.status).toBe('fechada_excepcionalmente');
    expect(during.isOpen).toBe(false);
    expect(during.isHumanConfirmed).toBe(true);
    expect(during.reason).toBe('Manutenção elétrica');

    const afterExpiry = computeOpeningStatus(
      schedules,
      [override],
      fromBahiaDateTime('2026-12-31', '12:05')
    );
    expect(afterExpiry.status).toBe('abertura_prevista');
    expect(afterExpiry.isOpen).toBe(true);
    expect(afterExpiry.isHumanConfirmed).toBe(false);
  });
});

describe('Recorrência, virada de ano e regras de confissão', () => {
  const recurring: RecurringEvent[] = [
    {
      id: 'rec_conf',
      title: 'Atendimento de Confissões',
      category: 'confissao',
      daysOfWeek: [5], // sexta-feira
      startTime: '15:00',
      endTime: '17:00',
      location: 'Confessionários',
      defaultPriestIds: [],
      requiresConfirmation: true,
      active: true,
      effectiveFrom: '2026-12-01',
    },
  ];

  it('gera ocorrências cruzando a virada de ano e preserva cancelamentos individuais', () => {
    // 2026-12-25 (sexta), 2027-01-01 (sexta), 2027-01-08 (sexta)
    const cancelled: EventOccurrence = {
      id: 'occ_rec_conf_2027-01-01',
      recurringEventId: 'rec_conf',
      title: 'Atendimento de Confissões',
      category: 'confissao',
      date: '2027-01-01',
      startTime: '15:00',
      endTime: '17:00',
      location: 'Confessionários',
      priestIds: [],
      status: 'cancelada',
      requiresConfirmation: true,
      cancellationReason: 'Feriado de Ano Novo',
      updatedAt: '2026-12-30T10:00:00-03:00',
    };

    const list = materializeOccurrences(recurring, [cancelled], '2026-12-24', '2027-01-10');
    expect(list.map((o) => o.date)).toEqual(['2026-12-25', '2027-01-01', '2027-01-08']);
    expect(list[1]!.status).toBe('cancelada');
    expect(list[2]!.status).toBe('aguardando_confirmacao');
  });

  it('encerramento de horário sem confirmação nunca implica que a confissão foi confirmada', () => {
    const occ: EventOccurrence = {
      id: 'occ_1',
      title: 'Confissões',
      category: 'confissao',
      date: '2026-12-25',
      startTime: '15:00',
      endTime: '17:00',
      location: 'Confessionários',
      priestIds: [],
      status: 'aguardando_confirmacao',
      requiresConfirmation: true,
      updatedAt: '2026-12-24T09:00:00-03:00',
    };

    const afterEnd = computeOccurrence(occ, fromBahiaDateTime('2026-12-25', '17:30'));
    expect(afterEnd.effectiveStatus).toBe('encerrada');
    expect(afterEnd.wasConfirmedBeforeEnding).toBe(false);
  });

  it('identifica pendência na véspera às 9h e reapresenta no dia às 8h', () => {
    // 2026-12-31 (quinta) -> véspera de sexta 2027-01-01
    const eve9h = fromBahiaDateTime('2026-12-31', '09:30');
    const occsEve = getComputedOccurrencesInRange(recurring, [], '2026-12-31', '2027-01-02', eve9h);
    const pendingEve = getPendingConfirmations(occsEve);
    expect(pendingEve).toHaveLength(1);
    const remindersEve = getAdminReminders(pendingEve, eve9h);
    expect(remindersEve[0]?.timing).toBe('vespera_9h');

    // No dia, às 8h30, ainda pendente
    const day8h = fromBahiaDateTime('2027-01-01', '08:30');
    const occsDay = getComputedOccurrencesInRange(recurring, [], '2027-01-01', '2027-01-02', day8h);
    const pendingDay = getPendingConfirmations(occsDay);
    expect(pendingDay).toHaveLength(1);
    const remindersDay = getAdminReminders(pendingDay, day8h);
    expect(remindersDay[0]?.timing).toBe('dia_8h');
  });
});

describe('Expiração automática de avisos', () => {
  it('remove avisos expirados da listagem ativa', () => {
    const announcements: Announcement[] = [
      {
        id: 'a1',
        title: 'Aviso com prazo',
        content: 'Texto',
        category: 'urgente',
        important: true,
        publishedAt: '2026-12-01T08:00:00-03:00',
        expiresAt: '2026-12-05T23:59:00-03:00',
        updatedAt: '2026-12-01T08:00:00-03:00',
        authorName: 'Maria',
        versions: [],
      },
    ];

    expect(getActiveAnnouncements(announcements, fromBahiaDateTime('2026-12-05', '12:00'))).toHaveLength(1);
    expect(getActiveAnnouncements(announcements, fromBahiaDateTime('2026-12-06', '00:05'))).toHaveLength(0);
  });
});
