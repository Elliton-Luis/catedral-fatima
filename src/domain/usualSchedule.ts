import type { DayOfWeek, EventCategory, RecurringEvent } from './models';
import { capitalize, DAY_NAMES_FULL, formatTimeBr, timeToMinutes } from './dateUtils';
import { CATEGORY_LABELS } from './rules';

/**
 * "Horários de sempre": a programação semanal resumida por dia, montada a partir
 * da programação recorrente que a secretaria já cadastra. Dias com exatamente a
 * mesma programação são agrupados ("Segunda a sábado").
 */

export interface UsualScheduleLine {
  category: EventCategory;
  label: string; // "Missas", "Confissões", "Novena de Natal"...
  times: string[]; // HH:mm, ordenados
  timesLabel: string; // "7h30, 10h e 19h"
  location: string;
  needsConfirmation: boolean;
}

export interface UsualScheduleGroup {
  days: DayOfWeek[];
  daysLabel: string; // "Segunda a sábado"
  lines: UsualScheduleLine[];
}

/** Ordem de leitura: segunda a domingo (permite "Segunda a sábado"). */
const WEEK_ORDER: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];

const CATEGORY_ORDER: EventCategory[] = [
  'missa',
  'missa_extraordinaria',
  'confissao',
  'adoracao',
  'oracao',
  'novena',
  'festividade',
  'outra',
];

function joinPt(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

function lineLabel(category: EventCategory, title: string, count: number): string {
  if (category === 'missa' || category === 'missa_extraordinaria') return count > 1 ? 'Missas' : 'Missa';
  if (category === 'confissao' || category === 'adoracao') return CATEGORY_LABELS[category];
  return title;
}

function daysLabel(days: DayOfWeek[]): string {
  const names = days.map((d) => DAY_NAMES_FULL[d]);
  if (days.length === 1) return capitalize(names[0]!);
  if (days.length === 2) return capitalize(`${names[0]!.replace('-feira', '')} e ${names[1]}`);
  return capitalize(`${names[0]!.replace('-feira', '')} a ${names[names.length - 1]}`);
}

function isInEffect(rec: RecurringEvent, todayKey: string): boolean {
  if (!rec.active) return false;
  // Mostra o que vale hoje: regras que só começam no futuro ainda não entram.
  if (rec.effectiveFrom > todayKey) return false;
  if (rec.effectiveUntil && rec.effectiveUntil < todayKey) return false;
  return true;
}

function buildDayLines(events: RecurringEvent[]): UsualScheduleLine[] {
  const groups = new Map<string, { category: EventCategory; title: string; location: string; times: Set<string>; needsConfirmation: boolean }>();
  for (const ev of events) {
    const isGeneric = ['missa', 'missa_extraordinaria', 'confissao', 'adoracao'].includes(ev.category);
    const key = `${ev.category}|${isGeneric ? '' : ev.title}|${ev.location}`;
    const g = groups.get(key) ?? {
      category: ev.category,
      title: ev.title,
      location: ev.location,
      times: new Set<string>(),
      needsConfirmation: false,
    };
    g.times.add(ev.startTime);
    g.needsConfirmation ||= ev.requiresConfirmation;
    groups.set(key, g);
  }

  return Array.from(groups.values())
    .map((g) => {
      const times = Array.from(g.times).sort((a, b) => timeToMinutes(a) - timeToMinutes(b));
      return {
        category: g.category,
        label: lineLabel(g.category, g.title, times.length),
        times,
        timesLabel: joinPt(times.map(formatTimeBr)),
        location: g.location,
        needsConfirmation: g.needsConfirmation,
      };
    })
    .sort((a, b) => {
      const byCat = CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
      if (byCat !== 0) return byCat;
      return timeToMinutes(a.times[0]!) - timeToMinutes(b.times[0]!);
    });
}

export function buildUsualSchedule(recurringEvents: RecurringEvent[], todayKey: string): UsualScheduleGroup[] {
  const inEffect = recurringEvents.filter((r) => isInEffect(r, todayKey));

  const perDay = WEEK_ORDER.map((day) => ({
    day,
    lines: buildDayLines(inEffect.filter((r) => r.daysOfWeek.includes(day))),
  }));

  // Agrupa dias seguidos com exatamente a mesma programação.
  const result: UsualScheduleGroup[] = [];
  let prevKey = '';
  for (const { day, lines } of perDay) {
    if (lines.length === 0) {
      prevKey = '';
      continue;
    }
    const key = JSON.stringify(lines);
    const last = result[result.length - 1];
    if (last && key === prevKey) {
      last.days.push(day);
    } else {
      result.push({ days: [day], daysLabel: '', lines });
    }
    prevKey = key;
  }
  for (const g of result) g.daysLabel = daysLabel(g.days);
  return result;
}
