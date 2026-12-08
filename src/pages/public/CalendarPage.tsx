import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  List,
  MapPin,
  RotateCcw,
  User,
} from 'lucide-react';
import type { ComputedOccurrence, EventCategory, Priest } from '../../domain/models';
import {
  addDaysToDateKey,
  capitalize,
  DAY_NAMES_SHORT,
  formatFullDateBr,
  formatRelativeDayLabel,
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

type FilterType = 'todas' | 'missa' | 'confissao' | 'adoracao' | 'outras';

const FILTER_OPTIONS: { id: FilterType; label: string; color?: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'missa', label: 'Missas', color: '#1D4ED8' },
  { id: 'confissao', label: 'Confissões', color: '#D97706' },
  { id: 'adoracao', label: 'Adoração', color: '#7C3AED' },
  { id: 'outras', label: 'Outras', color: '#DB2777' },
];

function matchesFilter(cat: EventCategory, filter: FilterType): boolean {
  if (filter === 'todas') return true;
  if (filter === 'missa') return cat === 'missa' || cat === 'missa_extraordinaria';
  if (filter === 'confissao') return cat === 'confissao';
  if (filter === 'adoracao') return cat === 'adoracao';
  return cat === 'novena' || cat === 'festividade' || cat === 'oracao' || cat === 'outra';
}

function getCategorySquareColor(cat: EventCategory): string {
  if (cat === 'missa' || cat === 'missa_extraordinaria') return '#1D4ED8';
  if (cat === 'confissao') return '#D97706';
  if (cat === 'adoracao') return '#7C3AED';
  return '#DB2777';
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
  const dayDetailsRef = useRef<HTMLElement | null>(null);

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

  const selectDateAndSyncMonth = (nextDateKey: string) => {
    setSelectedDate(nextDateKey);
    const [y, m] = nextDateKey.split('-').map(Number);
    if (y && m && (y !== year || m !== month)) {
      setYear(y);
      setMonth(m);
    }
  };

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
    selectDateAndSyncMonth(todayKey);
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
    if (occ.priestPending) return 'Ainda não definido';
    const names = occ.priestIds
      .map((id) => priests.find((p) => p.id === id))
      .filter((p): p is Priest => Boolean(p))
      .map(formatPriestName);
    return names.length > 0 ? names.join(', ') : null;
  };

  const getCategoryCardStyle = (cat: EventCategory) => {
    if (cat === 'missa' || cat === 'missa_extraordinaria') {
      return 'border-[#C9DAF2] border-l-4 border-l-[#1D4ED8] bg-[#F7FAFF]';
    }
    if (cat === 'confissao') {
      return 'border-[#F3D79B] border-l-4 border-l-[#D97706] bg-[#FFFBF0]';
    }
    if (cat === 'adoracao') {
      return 'border-[#DCCDF5] border-l-4 border-l-[#7C3AED] bg-[#FAF7FF]';
    }
    return 'border-[#F2CADB] border-l-4 border-l-[#DB2777] bg-[#FFF7FA]';
  };

  const renderEventCard = (occ: ComputedOccurrence) => {
    const priestText = renderPriestNames(occ);
    return (
      <article
        key={occ.id}
        className={`rounded-2xl border p-5 space-y-3 shadow-2xs ${getCategoryCardStyle(occ.category)}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#3D4654]">
              <span
                className="h-3.5 w-3.5 rounded-[3px] shrink-0"
                style={{ backgroundColor: getCategorySquareColor(occ.category) }}
                aria-hidden="true"
              />
              <span>{CATEGORY_LABELS[occ.category]}</span>
            </div>
            <h3
              className={`text-xl font-bold ${
                occ.effectiveStatus === 'cancelada'
                  ? 'line-through text-[#4B5565]'
                  : 'text-[#171D26]'
              }`}
            >
              {occ.title}
            </h3>
          </div>
          <OccurrenceStatusBadge occurrence={occ} />
        </div>

        <dl className="space-y-1.5 text-base text-[#171D26] border-t border-[#F0EAE0] pt-3">
          <div className="flex items-start gap-2">
            <Clock className="h-5 w-5 text-[#1B3B6F] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <dt className="inline font-semibold">Horário: </dt>
              <dd className="inline">
                Das {formatTimeBr(occ.startTime)} às {formatTimeBr(occ.endTime)}
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <MapPin className="h-5 w-5 text-[#A67C2E] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <dt className="inline font-semibold">Local: </dt>
              <dd className="inline">{occ.location}</dd>
            </div>
          </div>

          {priestText && (
            <div className="flex items-start gap-2">
              <User className="h-5 w-5 text-[#1B3B6F] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <dt className="inline font-semibold">Sacerdote: </dt>
                <dd className="inline">{priestText}</dd>
              </div>
            </div>
          )}
        </dl>

        {occ.cancellationReason && (
          <p className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-base text-rose-900">
            <strong>Motivo do cancelamento:</strong> {occ.cancellationReason}
          </p>
        )}

        {occ.notes && (
          <p className="text-base text-[#3D4654]">
            <strong className="text-[#171D26]">Observações:</strong> {occ.notes}
          </p>
        )}

        {occ.category === 'confissao' && occ.effectiveStatus === 'aguardando_confirmacao' && (
          <p className="text-sm text-amber-950 bg-amber-50 border border-amber-300 rounded-xl px-4 py-2.5">
            Este horário é habitual e ainda aguarda confirmação da secretaria. Consulte novamente
            antes de sair de casa.
          </p>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & View Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1B3B6F]">
            Calendário
          </h1>
          <p className="text-base text-[#3D4654]">
            Toque em um dia para ver os horários e locais por extenso.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#E3DDD1] bg-white p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode('mes')}
            className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-lg px-4 py-2 text-base font-semibold ${
              viewMode === 'mes' ? 'bg-[#1B3B6F] text-white' : 'text-[#3D4654] hover:text-[#1B3B6F]'
            }`}
          >
            <CalendarIcon className="h-4 w-4" aria-hidden="true" />
            <span>Ver por mês</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('lista')}
            className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-lg px-4 py-2 text-base font-semibold ${
              viewMode === 'lista'
                ? 'bg-[#1B3B6F] text-white'
                : 'text-[#3D4654] hover:text-[#1B3B6F]'
            }`}
          >
            <List className="h-4 w-4" aria-hidden="true" />
            <span>Ver em lista</span>
          </button>
        </div>
      </div>

      {/* Unified Filter + Color Legend Bar */}
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filtrar por atividade e ver cores"
      >
        {FILTER_OPTIONS.map((opt) => {
          const active = filter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleFilterChange(opt.id)}
              aria-pressed={active}
              className={`inline-flex min-h-[48px] items-center gap-2 rounded-full px-4 py-2 text-base font-semibold border transition-colors ${
                active
                  ? 'bg-[#1B3B6F] text-white border-[#1B3B6F]'
                  : 'bg-white text-[#171D26] border-[#E3DDD1] hover:bg-[#FAF8F3] hover:border-[#1B3B6F]'
              }`}
            >
              {opt.color && (
                <span
                  className={`h-3.5 w-3.5 rounded-[3px] shrink-0 ${
                    active ? 'ring-1 ring-white/80' : ''
                  }`}
                  style={{ backgroundColor: opt.color }}
                  aria-hidden="true"
                />
              )}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="h-72 rounded-2xl bg-[#F3EFE6] animate-pulse" />
      ) : viewMode === 'mes' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-6 items-start">
          {/* Left column: Month navigation + Grid */}
          <div className="rounded-2xl border border-[#E3DDD1] bg-white p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="Mês anterior"
                  className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-[#E3DDD1] hover:bg-[#FAF8F3]"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#1B3B6F] min-w-[165px] text-center">
                  {capitalize(MONTH_NAMES_FULL[month - 1] ?? '')} {year}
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
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#1B3B6F] px-3.5 py-2 text-sm font-bold text-[#1B3B6F] hover:bg-[#E9EFF7]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Hoje</span>
              </button>
            </div>

            <div>
              <div className="grid grid-cols-7 text-center text-sm font-semibold text-[#3D4654] pb-2 border-b border-[#F0EAE0]">
                {([0, 1, 2, 3, 4, 5, 6] as const).map((d) => (
                  <div key={d} className="py-1">
                    {DAY_NAMES_SHORT[d]}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5 pt-2">
                {Array.from({ length: leadingBlanks }).map((_, idx) => (
                  <div key={`blank_${idx}`} aria-hidden="true" />
                ))}

                {monthKeys.map((dateKey) => {
                  const dayNum = Number(dateKey.split('-')[2]);
                  const dayEvents = byDate.get(dateKey) ?? [];
                  const activeEvents = dayEvents.filter((e) => e.effectiveStatus !== 'cancelada');
                  const isSelected = selectedDate === dateKey;
                  const isToday = todayKey === dateKey;

                  const activitySquares: {
                    key: string;
                    color: string;
                    selectedColor: string;
                    label: string;
                  }[] = [];
                  if (
                    activeEvents.some(
                      (e) => e.category === 'missa' || e.category === 'missa_extraordinaria'
                    )
                  ) {
                    activitySquares.push({
                      key: 'missa',
                      color: '#1D4ED8',
                      selectedColor: '#93C5FD',
                      label: 'Missas',
                    });
                  }
                  if (activeEvents.some((e) => e.category === 'confissao')) {
                    activitySquares.push({
                      key: 'confissao',
                      color: '#D97706',
                      selectedColor: '#FCD34D',
                      label: 'Confissões',
                    });
                  }
                  if (activeEvents.some((e) => e.category === 'adoracao')) {
                    activitySquares.push({
                      key: 'adoracao',
                      color: '#7C3AED',
                      selectedColor: '#C4B5FD',
                      label: 'Adoração',
                    });
                  }
                  if (
                    activeEvents.some(
                      (e) =>
                        e.category === 'novena' ||
                        e.category === 'festividade' ||
                        e.category === 'oracao' ||
                        e.category === 'outra'
                    )
                  ) {
                    activitySquares.push({
                      key: 'outras',
                      color: '#DB2777',
                      selectedColor: '#F9A8D4',
                      label: 'Outras atividades',
                    });
                  }

                  return (
                    <button
                      key={dateKey}
                      type="button"
                      onClick={() => {
                        setSelectedDate(dateKey);
                        if (window.innerWidth < 1024) {
                          window.setTimeout(() => {
                            dayDetailsRef.current?.scrollIntoView({
                              behavior: 'smooth',
                              block: 'start',
                            });
                          }, 50);
                        }
                      }}
                      aria-label={`${formatFullDateBr(dateKey)}, ${dayEvents.length} atividades`}
                      aria-pressed={isSelected}
                      className={`min-h-[62px] sm:min-h-[70px] rounded-xl p-1.5 flex flex-col items-center justify-between border transition-colors ${
                        isSelected
                          ? 'bg-[#1B3B6F] text-white border-[#1B3B6F] shadow-sm'
                          : isToday
                            ? 'bg-[#FBF5E8] text-[#171D26] border-2 border-[#A67C2E]'
                            : 'bg-white text-[#171D26] border-[#ECE6DA] hover:bg-[#FAF8F3] hover:border-[#1B3B6F]'
                      }`}
                    >
                      <div className="flex flex-col items-center leading-none">
                        <span className="text-base font-bold">{dayNum}</span>
                        {isToday && (
                          <span
                            className={`text-[10px] font-bold uppercase tracking-tight mt-0.5 ${
                              isSelected ? 'text-[#FDE4A6]' : 'text-[#8C6520]'
                            }`}
                          >
                            Hoje
                          </span>
                        )}
                      </div>

                      {activitySquares.length > 0 ? (
                        <div
                          className="flex flex-wrap items-center justify-center gap-1 pt-1"
                          aria-hidden="true"
                        >
                          {activitySquares.map((sq) => (
                            <span
                              key={sq.key}
                              className="h-2.5 w-2.5 rounded-[3px]"
                              style={{
                                backgroundColor: isSelected ? sq.selectedColor : sq.color,
                              }}
                              title={sq.label}
                            />
                          ))}
                        </div>
                      ) : (
                        <span className="h-2.5" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right column (or below on mobile): Selected Day Full Details */}
          <section
            ref={dayDetailsRef}
            aria-labelledby="heading-dia-selecionado"
            className="space-y-4 scroll-mt-24"
          >
            <div className="rounded-2xl border border-[#D4E0F0] bg-[#E9EFF7]/60 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  {selectedDate && todayKey && (
                    <p className="text-sm font-bold text-[#1B3B6F]">
                      {formatRelativeDayLabel(selectedDate, todayKey)}
                    </p>
                  )}
                  <h3
                    id="heading-dia-selecionado"
                    className="font-heading text-2xl font-bold text-[#171D26]"
                  >
                    {selectedDate
                      ? capitalize(formatFullDateBr(selectedDate))
                      : 'Toque em um dia do calendário'}
                  </h3>
                  {selectedDate && (
                    <p className="text-sm text-[#3D4654] mt-0.5">
                      {selectedDayEvents.length === 0
                        ? 'Nenhuma atividade encontrada para este dia.'
                        : selectedDayEvents.length === 1
                          ? '1 atividade programada'
                          : `${selectedDayEvents.length} atividades programadas`}
                    </p>
                  )}
                </div>
              </div>

              {/* Simple day-by-day step buttons */}
              {selectedDate && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => selectDateAndSyncMonth(addDaysToDateKey(selectedDate, -1))}
                    className="min-h-[44px] rounded-xl border border-[#C6D5EB] bg-white px-3 py-2 text-sm font-bold text-[#1B3B6F] hover:bg-[#FAF8F3] inline-flex items-center justify-center gap-1"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Dia anterior</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => selectDateAndSyncMonth(addDaysToDateKey(selectedDate, 1))}
                    className="min-h-[44px] rounded-xl border border-[#C6D5EB] bg-white px-3 py-2 text-sm font-bold text-[#1B3B6F] hover:bg-[#FAF8F3] inline-flex items-center justify-center gap-1"
                  >
                    <span>Próximo dia</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {selectedDayEvents.length === 0 ? (
              <div className="rounded-2xl border border-[#E3DDD1] bg-white p-5 text-base text-[#3D4654]">
                Nenhuma atividade encontrada para este dia com o filtro selecionado.
              </div>
            ) : (
              <div className="space-y-3">{selectedDayEvents.map(renderEventCard)}</div>
            )}
          </section>
        </div>
      ) : (
        /* List View */
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E3DDD1] bg-white p-3.5">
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
              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#1B3B6F] px-4 py-2 text-base font-bold text-[#1B3B6F] hover:bg-[#E9EFF7]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Ir para hoje</span>
            </button>
          </div>

          {Array.from(byDate.entries()).length === 0 ? (
            <div className="rounded-2xl border border-[#E3DDD1] bg-white p-6 text-base text-[#3D4654]">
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
