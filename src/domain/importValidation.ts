import type {
  Announcement,
  CathedralDatabase,
  EventOccurrence,
  OpeningOverride,
  OpeningSchedule,
  Priest,
  RecurringEvent,
  Settings,
} from './models';

/**
 * Validação do JSON importado pela tela de Configurações.
 *
 * Objetivo: nunca gravar um arquivo incompleto, de outra igreja ou com dados
 * inconsistentes. Em caso de problema, devolve mensagens em linguagem simples
 * (no máximo MAX_ERRORS) dizendo onde está cada erro.
 */

const MAX_ERRORS = 5;

const EVENT_CATEGORIES = [
  'missa',
  'missa_extraordinaria',
  'confissao',
  'adoracao',
  'oracao',
  'novena',
  'festividade',
  'outra',
] as const;
const OCCURRENCE_STATUSES = ['prevista', 'aguardando_confirmacao', 'confirmada', 'cancelada'] as const;
const ANNOUNCEMENT_CATEGORIES = ['urgente', 'celebracoes', 'pastoral', 'comunidade', 'funcionamento'] as const;
const OVERRIDE_KINDS = ['confirmed_open', 'confirmed_closed', 'exceptional_closed', 'follow_schedule'] as const;
const PRIEST_TITLES = ['Pe.', 'Mons.', 'Dom', 'Frei', 'Diác.'] as const;

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Partes do banco que o arquivo importado substitui. */
export type ImportedChurchData = Pick<
  CathedralDatabase,
  | 'priests'
  | 'openingSchedules'
  | 'openingOverrides'
  | 'recurringEvents'
  | 'occurrences'
  | 'announcements'
  | 'settings'
>;

export type ImportValidationResult =
  | { ok: true; data: ImportedChurchData }
  | { ok: false; errors: string[] };

class Collector {
  errors: string[] = [];
  add(message: string): void {
    if (this.errors.length < MAX_ERRORS) this.errors.push(message);
  }
  get full(): boolean {
    return this.errors.length >= MAX_ERRORS;
  }
}

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function isOptionalString(v: unknown): boolean {
  return v === undefined || typeof v === 'string';
}

function isOneOf<T extends string>(list: readonly T[], v: unknown): v is T {
  return typeof v === 'string' && (list as readonly string[]).includes(v);
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

function checkTimeRange(c: Collector, where: string, start: unknown, end: unknown): void {
  if (!TIME_RE.test(String(start)) || !TIME_RE.test(String(end))) {
    c.add(`${where}: horário inválido (use o formato 19:00).`);
  } else if (String(start) >= String(end)) {
    c.add(`${where}: o horário de início (${start}) precisa ser antes do término (${end}).`);
  }
}

function checkUniqueIds(c: Collector, list: Obj[], label: string): void {
  const seen = new Set<string>();
  for (const item of list) {
    const id = item.id as string;
    if (seen.has(id)) c.add(`${label}: o código "${id}" aparece repetido.`);
    seen.add(id);
  }
}

function checkList(
  c: Collector,
  root: Obj,
  key: string,
  label: string,
  checkItem: (item: Obj, where: string) => void
): Obj[] {
  const value = root[key];
  if (!Array.isArray(value)) {
    c.add(`Falta a lista "${label}" no arquivo.`);
    return [];
  }
  value.forEach((item, i) => {
    if (c.full) return;
    const where = `${label}, item ${i + 1}`;
    if (!isObj(item) || !isNonEmptyString(item.id)) {
      c.add(`${where}: item sem código (id).`);
      return;
    }
    checkItem(item, `${where}${isNonEmptyString(item.title) ? ` ("${item.title}")` : ''}`);
  });
  const valid = value.filter((x): x is Obj => isObj(x) && isNonEmptyString(x.id));
  checkUniqueIds(c, valid, label);
  return valid;
}

const REQUIRED_SETTINGS: (keyof Settings)[] = [
  'cathedralName',
  'cityState',
  'address',
  'phone',
  'whatsapp',
  'email',
  'secretaryHoursNote',
  'mapsQuery',
  'demoNoticeText',
];

export function validateImportedChurchJson(
  parsed: unknown,
  options: { activeChurchId: string; schemaVersion: number }
): ImportValidationResult {
  const c = new Collector();

  if (!isObj(parsed)) {
    return { ok: false, errors: ['O arquivo não contém os dados de uma igreja.'] };
  }

  if (parsed.schemaVersion !== undefined && parsed.schemaVersion !== options.schemaVersion) {
    return {
      ok: false,
      errors: [
        `Este arquivo foi exportado de outra versão do sistema (versão ${String(parsed.schemaVersion)}; a atual é ${options.schemaVersion}). Exporte novamente a partir da versão atual.`,
      ],
    };
  }

  // ---------- Configurações ----------
  const settings = parsed.settings;
  if (!isObj(settings)) {
    c.add('Faltam as informações da igreja (settings).');
  } else {
    for (const key of REQUIRED_SETTINGS) {
      if (!isNonEmptyString(settings[key])) c.add(`Informações da igreja: o campo "${key}" está vazio ou ausente.`);
    }
    if (settings.churchId !== undefined && settings.churchId !== options.activeChurchId) {
      return {
        ok: false,
        errors: [
          `Este arquivo pertence a outra igreja ("${String(settings.cathedralName ?? settings.churchId)}"). Selecione essa igreja antes de importar.`,
        ],
      };
    }
  }

  // ---------- Sacerdotes ----------
  const priests = checkList(c, parsed, 'priests', 'Sacerdotes', (p, where) => {
    if (!isOneOf(PRIEST_TITLES, p.title)) c.add(`${where}: título inválido (use Pe., Mons., Dom, Frei ou Diác.).`);
    if (!isNonEmptyString(p.name)) c.add(`${where}: nome vazio.`);
    if (typeof p.active !== 'boolean') c.add(`${where}: falta indicar se está ativo.`);
  });
  const priestIds = new Set(priests.map((p) => p.id as string));

  const checkPriestRefs = (ids: unknown, where: string) => {
    if (!isStringArray(ids)) {
      c.add(`${where}: lista de sacerdotes inválida.`);
      return;
    }
    for (const id of ids) {
      if (!priestIds.has(id)) c.add(`${where}: sacerdote "${id}" não existe na lista de sacerdotes.`);
    }
  };

  // ---------- Horário de funcionamento ----------
  checkList(c, parsed, 'openingSchedules', 'Horário de funcionamento', (s, where) => {
    if (!Number.isInteger(s.dayOfWeek) || (s.dayOfWeek as number) < 0 || (s.dayOfWeek as number) > 6) {
      c.add(`${where}: dia da semana inválido (0 = domingo ... 6 = sábado).`);
    }
    if (typeof s.closedAllDay !== 'boolean') c.add(`${where}: falta indicar se fica fechada o dia todo.`);
    if (!Array.isArray(s.intervals)) {
      c.add(`${where}: faltam os intervalos de horário.`);
    } else {
      s.intervals.forEach((iv, j) => {
        if (!isObj(iv)) c.add(`${where}, intervalo ${j + 1}: formato inválido.`);
        else checkTimeRange(c, `${where}, intervalo ${j + 1}`, iv.start, iv.end);
      });
    }
  });

  // ---------- Situações confirmadas (aberta/fechada) ----------
  checkList(c, parsed, 'openingOverrides', 'Situações de abertura', (o, where) => {
    if (!isOneOf(OVERRIDE_KINDS, o.kind)) c.add(`${where}: tipo de situação inválido.`);
    if (!isNonEmptyString(o.startsAt)) c.add(`${where}: falta a data de início.`);
  });

  // ---------- Programação recorrente ----------
  const recurring = checkList(c, parsed, 'recurringEvents', 'Programação', (r, where) => {
    if (!isNonEmptyString(r.title)) c.add(`${where}: nome da atividade vazio.`);
    if (!isOneOf(EVENT_CATEGORIES, r.category)) c.add(`${where}: categoria inválida.`);
    if (
      !Array.isArray(r.daysOfWeek) ||
      r.daysOfWeek.length === 0 ||
      !r.daysOfWeek.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    ) {
      c.add(`${where}: dias da semana inválidos.`);
    }
    checkTimeRange(c, where, r.startTime, r.endTime);
    if (typeof r.location !== 'string') c.add(`${where}: falta o local.`);
    checkPriestRefs(r.defaultPriestIds, where);
    if (typeof r.requiresConfirmation !== 'boolean') c.add(`${where}: falta indicar se precisa de confirmação.`);
    if (typeof r.active !== 'boolean') c.add(`${where}: falta indicar se está ativa.`);
    if (!DATE_RE.test(String(r.effectiveFrom))) c.add(`${where}: data de início inválida (use 2026-12-25).`);
    if (r.effectiveUntil !== undefined && !DATE_RE.test(String(r.effectiveUntil))) {
      c.add(`${where}: data de término inválida (use 2026-12-25).`);
    }
  });
  const recurringIds = new Set(recurring.map((r) => r.id as string));

  // ---------- Ocorrências (dias específicos) ----------
  checkList(c, parsed, 'occurrences', 'Atividades do calendário', (o, where) => {
    if (!isNonEmptyString(o.title)) c.add(`${where}: nome vazio.`);
    if (!isOneOf(EVENT_CATEGORIES, o.category)) c.add(`${where}: categoria inválida.`);
    if (!DATE_RE.test(String(o.date))) c.add(`${where}: data inválida (use 2026-12-25).`);
    checkTimeRange(c, where, o.startTime, o.endTime);
    if (!isOneOf(OCCURRENCE_STATUSES, o.status)) c.add(`${where}: situação inválida.`);
    checkPriestRefs(o.priestIds, where);
    if (o.recurringEventId !== undefined && !recurringIds.has(String(o.recurringEventId))) {
      c.add(`${where}: aponta para uma programação que não existe ("${String(o.recurringEventId)}").`);
    }
  });

  // ---------- Avisos ----------
  checkList(c, parsed, 'announcements', 'Avisos', (a, where) => {
    if (!isNonEmptyString(a.content)) c.add(`${where}: texto do aviso vazio.`);
    if (!isOneOf(ANNOUNCEMENT_CATEGORIES, a.category)) c.add(`${where}: categoria inválida.`);
    if (typeof a.important !== 'boolean') c.add(`${where}: falta indicar se é importante.`);
    if (!isNonEmptyString(a.publishedAt)) c.add(`${where}: falta a data de publicação.`);
    if (!isOptionalString(a.expiresAt)) c.add(`${where}: data de expiração inválida.`);
    if (!Array.isArray(a.versions)) c.add(`${where}: falta o histórico de versões.`);
  });

  if (c.errors.length > 0) {
    return { ok: false, errors: c.errors };
  }

  // Monta somente os campos conhecidos: nada extra do arquivo entra no banco.
  const p = parsed as Obj;
  return {
    ok: true,
    data: {
      priests: p.priests as Priest[],
      openingSchedules: p.openingSchedules as OpeningSchedule[],
      openingOverrides: p.openingOverrides as OpeningOverride[],
      recurringEvents: p.recurringEvents as RecurringEvent[],
      occurrences: p.occurrences as EventOccurrence[],
      announcements: p.announcements as Announcement[],
      settings: { ...(p.settings as Settings), churchId: options.activeChurchId },
    },
  };
}
