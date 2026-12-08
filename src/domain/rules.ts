import type {
  AdminReminder,
  Announcement,
  ComputedOccurrence,
  DayOfWeek,
  EventCategory,
  EventOccurrence,
  OccurrenceStatus,
  OpeningOverride,
  OpeningSchedule,
  OpeningStatusSummary,
  Priest,
  RecurringEvent,
} from './models';
import {
  addDaysToDateKey,
  DAY_NAMES_FULL,
  diffCalendarDays,
  formatDateTimeBr,
  formatShortDateBr,
  formatTimeBr,
  fromBahiaDateTime,
  getBahiaParts,
  getDayOfWeekFromDateKey,
  timeToMinutes,
  toBahiaDateKey,
} from './dateUtils';

export const CATEGORY_LABELS: Record<EventCategory, string> = {
  missa: 'Santa Missa',
  missa_extraordinaria: 'Missa Extraordinária',
  confissao: 'Confissões',
  adoracao: 'Adoração ao Santíssimo',
  oracao: 'Oração',
  novena: 'Novena',
  festividade: 'Festividade',
  outra: 'Atividade Paroquial',
};

export const OCCURRENCE_STATUS_LABELS: Record<OccurrenceStatus, string> = {
  prevista: 'Prevista no horário habitual',
  aguardando_confirmacao: 'Aguardando confirmação da secretaria',
  confirmada: 'Confirmada pela secretaria',
  cancelada: 'Cancelada',
  encerrada: 'Horário encerrado',
};

export function formatPriestName(priest: Priest): string {
  return `${priest.title} ${priest.name}`;
}

export function getActiveOpeningOverride(
  overrides: OpeningOverride[],
  now: Date
): OpeningOverride | undefined {
  const nowMs = now.getTime();
  const active = overrides
    .filter((ov) => {
      const startMs = new Date(ov.startsAt).getTime();
      const endMs = ov.expiresAt ? new Date(ov.expiresAt).getTime() : Number.POSITIVE_INFINITY;
      return nowMs >= startMs && nowMs < endMs;
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return active[0];
}

function findNextOpeningLabel(
  schedules: OpeningSchedule[],
  todayKey: string,
  nowMinutes: number
): string | undefined {
  for (let offset = 0; offset <= 7; offset++) {
    const dateKey = addDaysToDateKey(todayKey, offset);
    const dow = getDayOfWeekFromDateKey(dateKey);
    const sched = schedules.find((s) => s.dayOfWeek === dow);
    if (!sched || sched.closedAllDay || sched.intervals.length === 0) continue;

    const sortedIntervals = [...sched.intervals].sort(
      (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)
    );

    for (const interval of sortedIntervals) {
      if (offset === 0 && timeToMinutes(interval.start) <= nowMinutes) {
        continue;
      }
      if (offset === 0) {
        return `Hoje às ${formatTimeBr(interval.start)}`;
      }
      if (offset === 1) {
        return `Amanhã (${DAY_NAMES_FULL[dow]}) às ${formatTimeBr(interval.start)}`;
      }
      return `${DAY_NAMES_FULL[dow]} (${formatShortDateBr(dateKey)}) às ${formatTimeBr(interval.start)}`;
    }
  }
  return undefined;
}

function findCurrentScheduleInterval(
  schedules: OpeningSchedule[],
  dayOfWeek: DayOfWeek,
  nowMinutes: number
) {
  const sched = schedules.find((s) => s.dayOfWeek === dayOfWeek);
  if (!sched) return { sched: undefined, currentInterval: undefined };
  if (sched.closedAllDay) return { sched, currentInterval: undefined };

  const currentInterval = sched.intervals.find(
    (iv) => nowMinutes >= timeToMinutes(iv.start) && nowMinutes < timeToMinutes(iv.end)
  );
  return { sched, currentInterval };
}

/**
 * Computes the cathedral's opening status.
 * Strictly separates human confirmation from automatic schedule prediction.
 */
export function computeOpeningStatus(
  schedules: OpeningSchedule[],
  overrides: OpeningOverride[],
  now: Date
): OpeningStatusSummary {
  const parts = getBahiaParts(now);
  const todayKey = toBahiaDateKey(now);
  const nowMinutes = parts.hour * 60 + parts.minute;
  const activeOverride = getActiveOpeningOverride(overrides, now);
  const { sched, currentInterval } = findCurrentScheduleInterval(
    schedules,
    parts.dayOfWeek,
    nowMinutes
  );

  if (activeOverride && activeOverride.kind !== 'follow_schedule') {
    const lastConfirmedAt = formatDateTimeBr(activeOverride.updatedAt);

    if (activeOverride.kind === 'exceptional_closed') {
      const expiresText = activeOverride.expiresAt
        ? `Previsão de retorno após ${formatDateTimeBr(activeOverride.expiresAt)}`
        : findNextOpeningLabel(schedules, todayKey, nowMinutes);
      return {
        status: 'fechada_excepcionalmente',
        isOpen: false,
        isHumanConfirmed: true,
        label: 'Fechada excepcionalmente',
        description: activeOverride.reason
          ? `Motivo informado: ${activeOverride.reason}`
          : 'A secretaria informou fechamento excepcional neste período.',
        reason: activeOverride.reason,
        opensAtLabel: expiresText,
        nextChangeLabel: expiresText,
        lastConfirmedAt,
        lastConfirmedBy: activeOverride.updatedByName,
        activeOverride,
      };
    }

    if (activeOverride.kind === 'confirmed_open') {
      const closesAtLabel = currentInterval
        ? `Fechamento previsto às ${formatTimeBr(currentInterval.end)}`
        : activeOverride.expiresAt
          ? `Confirmação válida até ${formatDateTimeBr(activeOverride.expiresAt)}`
          : undefined;
      return {
        status: 'aberta_confirmada',
        isOpen: true,
        isHumanConfirmed: true,
        label: 'Aberta — confirmada pela secretaria',
        description: 'A secretaria confirmou que a Catedral está aberta para visitação e oração.',
        closesAtLabel,
        nextChangeLabel: closesAtLabel,
        lastConfirmedAt,
        lastConfirmedBy: activeOverride.updatedByName,
        activeOverride,
      };
    }

    if (activeOverride.kind === 'confirmed_closed') {
      const nextOpen = activeOverride.expiresAt
        ? `Previsão de retorno após ${formatDateTimeBr(activeOverride.expiresAt)}`
        : findNextOpeningLabel(schedules, todayKey, nowMinutes);
      return {
        status: 'fechada_confirmada',
        isOpen: false,
        isHumanConfirmed: true,
        label: 'Fechada — confirmada pela secretaria',
        description: activeOverride.reason
          ? activeOverride.reason
          : 'A secretaria confirmou que a Catedral encontra-se fechada no momento.',
        reason: activeOverride.reason,
        opensAtLabel: nextOpen,
        nextChangeLabel: nextOpen,
        lastConfirmedAt,
        lastConfirmedBy: activeOverride.updatedByName,
        activeOverride,
      };
    }
  }

  if (!sched) {
    return {
      status: 'horario_nao_confirmado',
      isOpen: false,
      isHumanConfirmed: false,
      label: 'Horário não confirmado',
      description: 'Não há horário habitual cadastrado para hoje. Consulte a secretaria.',
      nextChangeLabel: findNextOpeningLabel(schedules, todayKey, nowMinutes),
    };
  }

  if (currentInterval) {
    const closesAtLabel = `Fechamento previsto às ${formatTimeBr(currentInterval.end)}`;
    return {
      status: 'abertura_prevista',
      isOpen: true,
      isHumanConfirmed: false,
      label: 'Abertura prevista pelo horário habitual',
      description:
        'Informação automática baseada no horário habitual (ainda não confirmada hoje pela secretaria).',
      closesAtLabel,
      nextChangeLabel: closesAtLabel,
    };
  }

  const nextOpen = findNextOpeningLabel(schedules, todayKey, nowMinutes);
  return {
    status: 'fechamento_previsto',
    isOpen: false,
    isHumanConfirmed: false,
    label: 'Fechamento previsto pelo horário habitual',
    description:
      'Fora do horário habitual de funcionamento (informação automática).',
    opensAtLabel: nextOpen,
    nextChangeLabel: nextOpen,
  };
}

export function buildRecurringOccurrenceId(recurringEventId: string, dateKey: string): string {
  return `occ_${recurringEventId}_${dateKey}`;
}

/**
 * Generates occurrences for all recurring events within [fromDateKey, toDateKey]
 * while preserving stored individual overrides, cancellations, confirmations, and past history.
 */
export function materializeOccurrences(
  recurringEvents: RecurringEvent[],
  storedOccurrences: EventOccurrence[],
  fromDateKey: string,
  toDateKey: string
): EventOccurrence[] {
  const byId = new Map<string, EventOccurrence>();
  const byRecurringDate = new Map<string, EventOccurrence>();

  for (const occ of storedOccurrences) {
    if (occ.date >= fromDateKey && occ.date <= toDateKey) {
      byId.set(occ.id, occ);
      if (occ.recurringEventId) {
        byRecurringDate.set(`${occ.recurringEventId}::${occ.date}`, occ);
      }
    }
  }

  const totalDays = diffCalendarDays(toDateKey, fromDateKey);
  if (totalDays >= 0) {
    for (let i = 0; i <= totalDays; i++) {
      const dateKey = addDaysToDateKey(fromDateKey, i);
      const dow = getDayOfWeekFromDateKey(dateKey);

      for (const rec of recurringEvents) {
        if (!rec.active) continue;
        if (dateKey < rec.effectiveFrom) continue;
        if (rec.effectiveUntil && dateKey > rec.effectiveUntil) continue;
        if (!rec.daysOfWeek.includes(dow)) continue;

        const lookupKey = `${rec.id}::${dateKey}`;
        if (byRecurringDate.has(lookupKey)) continue;

        const id = buildRecurringOccurrenceId(rec.id, dateKey);
        if (byId.has(id)) continue;

        const generated: EventOccurrence = {
          id,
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
          updatedAt: `${rec.effectiveFrom}T00:00:00-03:00`,
        };

        byId.set(id, generated);
        byRecurringDate.set(lookupKey, generated);
      }
    }
  }

  return Array.from(byId.values()).sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  });
}

/**
 * Evaluates effective status of an occurrence at a given instant.
 * Ending time marks the slot as 'encerrada', NEVER implying confirmation occurred.
 */
export function computeOccurrence(occ: EventOccurrence, now: Date): ComputedOccurrence {
  const todayKey = toBahiaDateKey(now);
  const diffDays = diffCalendarDays(occ.date, todayKey);
  const endInstant = fromBahiaDateTime(occ.date, occ.endTime);

  let effectiveStatus: OccurrenceStatus;
  if (occ.status === 'cancelada') {
    effectiveStatus = 'cancelada';
  } else if (now.getTime() >= endInstant.getTime()) {
    effectiveStatus = 'encerrada';
  } else {
    effectiveStatus = occ.status;
  }

  const wasConfirmedBeforeEnding = occ.status === 'confirmada';
  const isPendingAction =
    occ.requiresConfirmation &&
    occ.status === 'aguardando_confirmacao' &&
    effectiveStatus !== 'encerrada' &&
    effectiveStatus !== 'cancelada' &&
    (diffDays === 0 || diffDays === 1);

  return {
    ...occ,
    effectiveStatus,
    wasConfirmedBeforeEnding,
    isPendingAction,
    isToday: diffDays === 0,
    isTomorrow: diffDays === 1,
  };
}

export function getComputedOccurrencesInRange(
  recurringEvents: RecurringEvent[],
  storedOccurrences: EventOccurrence[],
  fromDateKey: string,
  toDateKey: string,
  now: Date
): ComputedOccurrence[] {
  const materialized = materializeOccurrences(
    recurringEvents,
    storedOccurrences,
    fromDateKey,
    toDateKey
  );
  return materialized.map((occ) => computeOccurrence(occ, now));
}

export function getPendingConfirmations(occurrences: ComputedOccurrence[]): ComputedOccurrence[] {
  return occurrences
    .filter((occ) => occ.isPendingAction)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
    });
}

/**
 * Simulates administrative reminders:
 * - Eve of confession at 9h
 * - Day of confession at 8h (if still pending)
 */
export function getAdminReminders(
  pending: ComputedOccurrence[],
  now: Date
): AdminReminder[] {
  const { hour } = getBahiaParts(now);
  const reminders: AdminReminder[] = [];

  for (const occ of pending) {
    if (occ.isTomorrow && hour >= 9) {
      reminders.push({
        id: `rem_vespera_${occ.id}`,
        occurrenceId: occ.id,
        timing: 'vespera_9h',
        title: `Lembrete das 9h — confirmar ${occ.title.toLowerCase()} de amanhã`,
        description: `Amanhã (${DAY_NAMES_FULL[getDayOfWeekFromDateKey(occ.date)]}), das ${formatTimeBr(occ.startTime)} às ${formatTimeBr(occ.endTime)}.`,
        occurrence: occ,
      });
    } else if (occ.isToday && hour >= 8) {
      reminders.push({
        id: `rem_dia_${occ.id}`,
        occurrenceId: occ.id,
        timing: 'dia_8h',
        title: `Lembrete das 8h — ${occ.title.toLowerCase()} de hoje ainda sem confirmação`,
        description: `Hoje, das ${formatTimeBr(occ.startTime)} às ${formatTimeBr(occ.endTime)}. Confirme para orientar os fiéis.`,
        occurrence: occ,
      });
    }
  }

  return reminders;
}

export function isAnnouncementExpired(announcement: Announcement, now: Date): boolean {
  if (!announcement.expiresAt) return false;
  return new Date(announcement.expiresAt).getTime() <= now.getTime();
}

export function getActiveAnnouncements(
  announcements: Announcement[],
  now: Date
): Announcement[] {
  return announcements
    .filter((a) => !a.archived && !isAnnouncementExpired(a, now))
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
}

export function getUrgentAnnouncements(
  announcements: Announcement[],
  now: Date
): Announcement[] {
  return getActiveAnnouncements(announcements, now).filter(
    (a) => a.important || a.category === 'urgente'
  );
}

export function getNextUpcomingByFilter(
  occurrences: ComputedOccurrence[],
  predicate: (occ: ComputedOccurrence) => boolean
): ComputedOccurrence | null {
  const candidates = occurrences.filter(
    (occ) =>
      predicate(occ) &&
      occ.effectiveStatus !== 'cancelada' &&
      occ.effectiveStatus !== 'encerrada'
  );
  return candidates[0] ?? null;
}

export function isMassCategory(category: EventCategory): boolean {
  return category === 'missa' || category === 'missa_extraordinaria';
}
