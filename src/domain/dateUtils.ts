import type { DayOfWeek, DemoClock } from './models';

export const BAHIA_TIMEZONE = 'America/Bahia';
export const BAHIA_OFFSET = '-03:00';
const BAHIA_OFFSET_MS = -3 * 60 * 60 * 1000;

export const DAY_NAMES_FULL: Record<DayOfWeek, string> = {
  0: 'domingo',
  1: 'segunda-feira',
  2: 'terça-feira',
  3: 'quarta-feira',
  4: 'quinta-feira',
  5: 'sexta-feira',
  6: 'sábado',
};

export const DAY_NAMES_SHORT: Record<DayOfWeek, string> = {
  0: 'Dom',
  1: 'Seg',
  2: 'Ter',
  3: 'Qua',
  4: 'Qui',
  5: 'Sex',
  6: 'Sáb',
};

export const MONTH_NAMES_FULL = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export interface BahiaDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
  dayOfWeek: DayOfWeek;
}

/**
 * Converts a Date (instant in time) to wall-clock components in America/Bahia (UTC-3, no DST).
 */
export function getBahiaParts(date: Date): BahiaDateParts {
  const shifted = new Date(date.getTime() + BAHIA_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    dayOfWeek: shifted.getUTCDay() as DayOfWeek,
  };
}

/**
 * Returns the current simulated Date based on DemoClock.
 */
export function getNowFromClock(clock: DemoClock, realNow: Date = new Date()): Date {
  const baseMs = clock.baseIso ? new Date(clock.baseIso).getTime() : realNow.getTime();
  return new Date(baseMs + clock.offsetMs);
}

/**
 * Formats an instant into an ISO string with -03:00 offset.
 */
export function toBahiaIso(date: Date): string {
  const p = getBahiaParts(date);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}${BAHIA_OFFSET}`;
}

/**
 * Returns YYYY-MM-DD in America/Bahia.
 */
export function toBahiaDateKey(date: Date): string {
  const p = getBahiaParts(date);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

/**
 * Builds a Date instant from YYYY-MM-DD and HH:mm in America/Bahia (-03:00).
 */
export function fromBahiaDateTime(dateKey: string, timeHHmm: string): Date {
  const [yStr, mStr, dStr] = dateKey.split('-');
  const [hStr, minStr] = timeHHmm.split(':');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const h = Number(hStr ?? 0);
  const min = Number(minStr ?? 0);
  const utcMs = Date.UTC(y, m - 1, d, h, min, 0) - BAHIA_OFFSET_MS;
  return new Date(utcMs);
}

/**
 * Adds N calendar days to a YYYY-MM-DD string, safely handling month and year rollovers.
 */
export function addDaysToDateKey(dateKey: string, days: number): string {
  const [yStr, mStr, dStr] = dateKey.split('-');
  const utc = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr) + days));
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(utc.getUTCDate())}`;
}

/**
 * Returns DayOfWeek (0-6) for a YYYY-MM-DD string.
 */
export function getDayOfWeekFromDateKey(dateKey: string): DayOfWeek {
  const [yStr, mStr, dStr] = dateKey.split('-');
  const utc = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr)));
  return utc.getUTCDay() as DayOfWeek;
}

/**
 * Returns difference in calendar days (dateKeyA - dateKeyB).
 */
export function diffCalendarDays(dateKeyA: string, dateKeyB: string): number {
  const [yA, mA, dA] = dateKeyA.split('-').map(Number);
  const [yB, mB, dB] = dateKeyB.split('-').map(Number);
  const utcA = Date.UTC(yA!, mA! - 1, dA!);
  const utcB = Date.UTC(yB!, mB! - 1, dB!);
  return Math.round((utcA - utcB) / (24 * 60 * 60 * 1000));
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function formatTimeBr(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  if (m === 0) return `${h}h`;
  return `${h}h${pad2(m)}`;
}

export function formatTimeRangeBr(start: string, end: string): string {
  return `das ${formatTimeBr(start)} às ${formatTimeBr(end)}`;
}

export function formatFullDateBr(dateKey: string): string {
  const [yStr, mStr, dStr] = dateKey.split('-');
  const dow = getDayOfWeekFromDateKey(dateKey);
  const monthName = MONTH_NAMES_FULL[Number(mStr) - 1] ?? '';
  return `${DAY_NAMES_FULL[dow]}, ${Number(dStr)} de ${monthName} de ${yStr}`;
}

export function formatShortDateBr(dateKey: string): string {
  const [, mStr, dStr] = dateKey.split('-');
  const monthName = (MONTH_NAMES_FULL[Number(mStr) - 1] ?? '').slice(0, 3);
  return `${Number(dStr)} de ${monthName}`;
}

export function formatRelativeDayLabel(dateKey: string, todayKey: string): string {
  const diff = diffCalendarDays(dateKey, todayKey);
  const dow = DAY_NAMES_FULL[getDayOfWeekFromDateKey(dateKey)];
  if (diff === 0) return `Hoje, ${dow}`;
  if (diff === 1) return `Amanhã, ${dow}`;
  if (diff === -1) return `Ontem, ${dow}`;
  return `${capitalize(dow)}, ${formatShortDateBr(dateKey)}`;
}

export function formatDateTimeBr(iso: string): string {
  const d = new Date(iso);
  const p = getBahiaParts(d);
  return `${pad2(p.day)}/${pad2(p.month)}/${p.year} às ${pad2(p.hour)}h${pad2(p.minute)}`;
}

export function formatGreeting(now: Date): string {
  const { hour } = getBahiaParts(now);
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function capitalize(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Generates all YYYY-MM-DD keys for a given year and month (1-12).
 */
export function getMonthDateKeys(year: number, month: number): string[] {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const keys: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    keys.push(`${year}-${pad2(month)}-${pad2(d)}`);
  }
  return keys;
}
