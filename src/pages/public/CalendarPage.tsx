import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  List,
  MapPin,
  RotateCcw,
  User,
} from 'lucide-react';
import type { ComputedOccurrence, EventCategory, Priest } from '../../domain/models';
import {
  capitalize,
  DAY_NAMES_SHORT,
  formatFullDateBr,
  formatTimeBr,
  getBahiaParts,
  getDayOfWeekFromDateKey,
  getMonthDateKeys,
  MONTH_NAMES_FULL,
  toBahiaDateKey,
} from '../../domain/dateUtils';
import { CATEGORY_LABELS, formatPriestName } from '../../domain/rules';
import { mockApi } from '../../services/mockApi';
import { useCathedral } from '../../services/CathedralContext';
import { OccurrenceStatusBadge } from '../../components/StatusBadges';

type FilterType = 'todas' | 'missa' | 'confissao' | 'adoracao' | 'oracao' | 'outras';

const FILTER_OPTIONS: { id: FilterType; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'missa', label: 'Missas' },
  { id: 'confissao', label: 'Confissões' },
  { id: 'adoracao', label: 'Adoração' },
  { id: 'oracao', label: 'Orações' },
  { id: 'outras', label: 'Outras' },
];

function matchesFilter(cat: EventCategory, filter: FilterType): boolean {
  if (filter === 'todas') return true;
  if (filter === 'missa') return cat === 'missa' || cat === 'missa_extraordinaria';
  if (filter === 'confissao') return cat === 'confissao';
  if (filter === 'adoracao') return cat === 'adoracao';
  if (filter === 'oracao') return cat === 'oracao';
  return cat === 'novena' || cat === 'festividade' || cat === 'outra';
}

export function CalendarPage() {
  const { revision } = useCathedral();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialFilter = (searchParams.get('filtro') as FilterType) || 'todas';

  const [todayKey, setTodayKey] = useState<string>('');
  const [year, setYear] = useState<number>(() => new Date().getFullYear());
  const [month, setMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [viewMode, setViewMode] = useState<'mes' | 'lista'>('mes');
  const [filter, setFilter] = useState<FilterType>(
    FILTER_OPTIONS.some((f) => f.id === initialFilter) ? initialFilter : 'todas'
  );
  const [occurrences, setOccurrences] = useState<ComputedOccurrence[]>([]);
  const [priests, setPriests] = useState<Priest[]>([]);
  const [loading, setLoading] = useState(true);

  // Sync initial clock once so DemoClock advances reflect accurately
  useEffect(() => {
    let active = true;
    mockApi.getCurrentNowIso().then((iso) => {
      if (!active) return;
      const now = new Date(iso);
      const parts = getBahiaParts(now);
      const key = toBahiaDateKey(now);
      setTodayKey(key);
      setYear((prev) => (selectedDate ? prev : parts.year));
      setMonth((prev) => (selectedDate ? prev : parts.month));
      setSelectedDate((prev) => prev || key);
    });
    return () => {
      active = false;
    };
  }, [revision]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    mockApi
      .getCalendarMonth(year, month)
      .then((res) => {
        if (!active) return;
        setOccurrences(res.occurrences);
        setPriests(res.priests);
        const now = new Date(res.nowIso);
        setTodayKey(toBahiaDateKey(now));
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [year, month, revision]);

  const filtered = useMemo(
    () => occurrences.filter((o) => matchesFilter(o.category, filter)),
    [occurrences, filter]
  );

  const byDate = useMemo(() => {
    const map = new Map<string, ComputedOccurrence[]>();
    for (const occ of filtered) {
      const list = map.get(occ.date) ?? [];
      list.push(occ);
      map.set(occ.date, list);
    }
    return map;
  }, [filtered]);

  const monthKeys = useMemo(() => getMonthDateKeys(year, month), [year, month]);
  const leadingBlanks = useMemo(() => {
    const first = monthKeys[0];
    return first ? getDayOfWeekFromDateKey(first) : 0;
  }, [monthKeys]);

  const selectedDayEvents = useMemo(
    () => (selectedDate ? (byDate.get(selectedDate) ?? []) : []),
    [byDate, selectedDate]
  );

  const goPrevMonth = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    if (!todayKey) return;
    const [y, m] = todayKey.split('-').map(Number);
    if (y && m) {
      setYear(y);
      setMonth(m);
      setSelectedDate(todayKey);
    }
  };

  const handleFilterChange = (next: FilterType) => {
    setFilter(next);
    if (next === 'todas') {
      searchParams.delete('filtro');
    } else {
      searchParams.set('filtro', next);
    }
    setSearchParams(searchParams, { replace: true });
  };

  const renderPriestNames = (occ: ComputedOccurrence) => {
    if (occ.priestPending) return 'Sacerdote ainda não definido';
    const names = occ.priestIds
      .map((id) => priests.find((p) => p.id === id))
      .filter((p): p is Priest => Boolean(p))
      .map(formatPriestName);
    return names.length > 0 ? names.join(', ') : null;
  };

  const renderEventCard = (occ: ComputedOccurrence) => {
    const priestText = renderPriestNames(occ);
    return (
      <article
        key={occ.id}
        className="rounded-xl border border-[#E3DDD1] bg-white p-4 space-y-2"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-[#1B3B6F]">
              {formatTimeBr(occ.startTime)} às {formatTimeBr(occ.endTime)} ·{' '}
              <span className="font-medium text-[#8C6520]">{CATEGORY_LABELS[occ.category]}</span>
            </p>
            <h3
              className={`font-heading text-xl font-bold ${
                occ.effectiveStatus === 'cancelada'
                  ? 'line-through text-[#4B5565]'
                  : 'text-[#1D2430]'
              }`}
            >
              {occ.title}
            </h3>
          </div>
          <OccurrenceStatusBadge occurrence={occ} />
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#4B5565]">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-4 w-4 text-[#A67C2E]" aria-hidden="true" />
            {occ.location}
          </span>
          {priestText && (
            <span className="inline-flex items-center gap-1">
              <User className="h-4 w-4 text-[#1B3B6F]" aria-hidden="true" />
              {priestText}
            </span>
          )}
        </div>

        {occ.cancellationReason && (
          <p className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-900">
            <strong>Motivo do cancelamento:</strong> {occ.cancellationReason}
          </p>
        )}

        {occ.notes && <p className="text-sm text-[#4B5565]">{occ.notes}</p>}

        {occ.category === 'confissao' && occ.effectiveStatus === 'aguardando_confirmacao' && (
          <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
            Este horário é uma previsão habitual e ainda aguarda confirmação da secretaria.
          </p>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1B3B6F]">
            Calendário Paroquial
          </h1>
          <p className="text-base text-[#4B5565]">
            Missas, confissões, adorações e celebrações da Catedral.
          </p>
        </div>

        {/* View Toggle */}
        <div className="inline-flex rounded-xl border border-[#E3DDD1] bg-white p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode('mes')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold ${
              viewMode === 'mes' ? 'bg-[#1B3B6F] text-white' : 'text-[#4B5565] hover:text-[#1B3B6F]'
            }`}
          >
            <CalendarIcon className="h-4 w-4" aria-hidden="true" />
            <span>Mês</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('lista')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold ${
              viewMode === 'lista'
                ? 'bg-[#1B3B6F] text-white'
                : 'text-[#4B5565] hover:text-[#1B3B6F]'
            }`}
          >
            <List className="h-4 w-4" aria-hidden="true" />
            <span>Lista</span>
          </button>
        </div>
      </div>

      {/* Month Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E3DDD1] bg-white p-3.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label="Mês anterior"
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[#E3DDD1] hover:bg-[#FAF8F3]"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <h2 className="font-heading text-2xl font-bold text-[#1B3B6F] min-w-[180px] text-center">
            {capitalize(MONTH_NAMES_FULL[month - 1] ?? '')} de {year}
          </h2>
          <button
            type="button"
            onClick={goNextMonth}
            aria-label="Próximo mês"
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[#E3DDD1] hover:bg-[#FAF8F3]"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={goToday}
          className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#1B3B6F] px-4 py-2 text-sm font-semibold text-[#1B3B6F] hover:bg-[#E9EFF7]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Ir para hoje</span>
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo de atividade">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => handleFilterChange(opt.id)}
            aria-pressed={filter === opt.id}
            className={`min-h-[44px] rounded-full px-4 py-2 text-sm font-semibold border transition-colors ${
              filter === opt.id
                ? 'bg-[#1B3B6F] text-white border-[#1B3B6F]'
                : 'bg-white text-[#1D2430] border-[#E3DDD1] hover:bg-[#E9EFF7]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-72 rounded-2xl bg-[#F3EFE6] animate-pulse" />
      ) : viewMode === 'mes' ? (
        <div className="space-y-6">
          {/* Monthly Grid */}
          <div className="rounded-2xl border border-[#E3DDD1] bg-white p-3 sm:p-4">
            <div className="grid grid-cols-7 text-center text-xs sm:text-sm font-semibold text-[#4B5565] pb-2 border-b border-[#F0EAE0]">
              {([0, 1, 2, 3, 4, 5, 6] as const).map((d) => (
                <div key={d} className="py-1">
                  {DAY_NAMES_SHORT[d]}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 pt-2">
              {Array.from({ length: leadingBlanks }).map((_, idx) => (
                <div key={`blank_${idx}`} aria-hidden="true" />
              ))}

              {monthKeys.map((dateKey) => {
                const dayNum = Number(dateKey.split('-')[2]);
                const dayEvents = byDate.get(dateKey) ?? [];
                const isSelected = selectedDate === dateKey;
                const isToday = todayKey === dateKey;

                const statusColors: { key: string; bg: string; label: string }[] = [];
                if (dayEvents.some((e) => e.effectiveStatus === 'confirmada')) {
                  statusColors.push({ key: 'confirmada', bg: '#C6ECD7', label: 'Confirmada' });
                }
                if (dayEvents.some((e) => e.effectiveStatus === 'aguardando_confirmacao')) {
                  statusColors.push({
                    key: 'aguardando',
                    bg: '#FDE4A6',
                    label: 'Aguardando confirmação',
                  });
                }
                if (dayEvents.some((e) => e.effectiveStatus === 'prevista')) {
                  statusColors.push({ key: 'prevista', bg: '#D2E2F7', label: 'Prevista' });
                }
                if (dayEvents.some((e) => e.effectiveStatus === 'cancelada')) {
                  statusColors.push({ key: 'cancelada', bg: '#F9CFD6', label: 'Cancelada' });
                }
                if (
                  statusColors.length === 0 &&
                  dayEvents.some((e) => e.effectiveStatus === 'encerrada')
                ) {
                  statusColors.push({ key: 'encerrada', bg: '#E7E3DC', label: 'Encerrada' });
                }

                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => setSelectedDate(dateKey)}
                    aria-label={`${formatFullDateBr(dateKey)}, ${dayEvents.length} atividades`}
                    aria-pressed={isSelected}
                    className={`relative overflow-hidden min-h-[56px] sm:min-h-[68px] rounded-xl flex items-center justify-center border transition-all ${
                      isSelected
                        ? 'border-[#1B3B6F] ring-2 ring-[#1B3B6F] ring-offset-1'
                        : isToday
                          ? 'border-2 border-[#A67C2E]'
                          : statusColors.length > 0
                            ? 'border-[#DCD5C8] hover:border-[#1B3B6F]'
                            : 'bg-white border-transparent hover:bg-[#FAF8F3] hover:border-[#E3DDD1]'
                    }`}
                  >
                    {/* Full-square color fill, split equally when multiple statuses exist */}
                    {statusColors.length > 0 && (
                      <div className="absolute inset-0 flex" aria-hidden="true">
                        {statusColors.map((seg) => (
                          <span
                            key={seg.key}
                            className="flex-1 h-full"
                            style={{ backgroundColor: seg.bg }}
                            title={seg.label}
                          />
                        ))}
                      </div>
                    )}

                    {/* Day number kept crisp and legible over single or split backgrounds */}
                    <span
                      className={`relative z-10 inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full text-sm sm:text-base font-bold ${
                        isSelected
                          ? 'bg-[#1B3B6F] text-white shadow-xs'
                          : isToday
                            ? 'bg-white/90 text-[#1B3B6F] ring-1 ring-[#A67C2E]'
                            : statusColors.length > 1
                              ? 'bg-white/75 text-[#171D26]'
                              : 'text-[#171D26]'
                      }`}
                    >
                      {dayNum}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 pt-3 border-t border-[#F0EAE0] flex flex-wrap gap-4 text-xs text-[#3D4654]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-3.5 w-3.5 rounded-sm border border-emerald-400"
                  style={{ backgroundColor: '#C6ECD7' }}
                  aria-hidden="true"
                />
                Confirmada
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-3.5 w-3.5 rounded-sm border border-amber-400"
                  style={{ backgroundColor: '#FDE4A6' }}
                  aria-hidden="true"
                />
                Aguardando confirmação
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-3.5 w-3.5 rounded-sm border border-[#9BB6DD]"
                  style={{ backgroundColor: '#D2E2F7' }}
                  aria-hidden="true"
                />
                Prevista
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-3.5 w-3.5 rounded-sm border border-rose-400"
                  style={{ backgroundColor: '#F9CFD6' }}
                  aria-hidden="true"
                />
                Cancelada
              </span>
            </div>
          </div>

          {/* Selected Day Details */}
          <section aria-labelledby="heading-dia-selecionado" className="space-y-3">
            <h3
              id="heading-dia-selecionado"
              className="font-heading text-2xl font-bold text-[#1B3B6F]"
            >
              {selectedDate ? capitalize(formatFullDateBr(selectedDate)) : 'Selecione um dia'}
            </h3>
            {selectedDayEvents.length === 0 ? (
              <div className="rounded-xl border border-[#E3DDD1] bg-white p-5 text-base text-[#4B5565]">
                Nenhuma atividade encontrada para este dia com o filtro atual.
              </div>
            ) : (
              <div className="space-y-3">{selectedDayEvents.map(renderEventCard)}</div>
            )}
          </section>
        </div>
      ) : (
        /* List View */
        <div className="space-y-6">
          {Array.from(byDate.entries()).length === 0 ? (
            <div className="rounded-2xl border border-[#E3DDD1] bg-white p-6 text-base text-[#4B5565]">
              Nenhuma atividade encontrada neste mês para o filtro selecionado.
            </div>
          ) : (
            Array.from(byDate.entries()).map(([dateKey, dayEvents]) => (
              <section key={dateKey} className="space-y-2.5">
                <h3 className="font-heading text-xl font-bold text-[#1B3B6F] border-b border-[#E3DDD1] pb-1">
                  {capitalize(formatFullDateBr(dateKey))}
                </h3>
                <div className="space-y-3">{dayEvents.map(renderEventCard)}</div>
              </section>
            ))
          )}
        </div>
      )}
    </div>
  );
}
