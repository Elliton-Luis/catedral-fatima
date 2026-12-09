import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Edit3, Plus, XCircle } from 'lucide-react';
import type { ComputedOccurrence } from '../../domain/models';
import {
  capitalize,
  formatFullDateBr,
  formatTimeBr,
  getBahiaParts,
  MONTH_NAMES_FULL,
  toBahiaDateKey,
} from '../../domain/dateUtils';
import { mockApi, MockApiError } from '../../services/mockApi';
import { useCathedral } from '../../services/CathedralContext';
import { OccurrenceStatusBadge } from '../../components/StatusBadges';
import { SingleOccurrenceForm } from '../../components/SingleOccurrenceForm';

export function AdminCalendarPage() {
  const { isOnline, revision, showToast } = useCathedral();
  const [searchParams] = useSearchParams();
  const initialDay = searchParams.get('dia') || '';

  const [year, setYear] = useState(() => new Date().getFullYear());
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [selectedDay, setSelectedDay] = useState(initialDay);
  const [occurrences, setOccurrences] = useState<ComputedOccurrence[]>([]);

  // Cancel confirmation state (max 3 taps!)
  const [cancellingOcc, setCancellingOcc] = useState<ComputedOccurrence | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Edit occurrence state (single day vs future recurring)
  const [editingOcc, setEditingOcc] = useState<ComputedOccurrence | null>(null);
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');
  const [editScope, setEditScope] = useState<'single' | 'future'>('single');
  const [saving, setSaving] = useState(false);

  // New one-off activity (e.g. Missa de Finados em outra comunidade)
  const [creating, setCreating] = useState(false);
  const [todayKey, setTodayKey] = useState('');

  useEffect(() => {
    let active = true;
    mockApi.getCurrentNowIso().then((iso) => {
      if (!active) return;
      const now = new Date(iso);
      const p = getBahiaParts(now);
      setTodayKey(toBahiaDateKey(now));
      if (!initialDay) {
        setYear(p.year);
        setMonth(p.month);
        setSelectedDay((prev) => prev || toBahiaDateKey(now));
      } else {
        const [y, m] = initialDay.split('-').map(Number);
        if (y && m) {
          setYear(y);
          setMonth(m);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [initialDay]);

  useEffect(() => {
    let active = true;
    mockApi.getCalendarMonth(year, month).then((res) => {
      if (active) setOccurrences(res.occurrences);
    });
    return () => {
      active = false;
    };
  }, [year, month, revision]);

  const groupedByDay = useMemo(() => {
    const map = new Map<string, ComputedOccurrence[]>();
    for (const occ of occurrences) {
      if (selectedDay && occ.date !== selectedDay) continue;
      const list = map.get(occ.date) ?? [];
      list.push(occ);
      map.set(occ.date, list);
    }
    return Array.from(map.entries());
  }, [occurrences, selectedDay]);

  const handleConfirmCancel = async () => {
    if (!cancellingOcc) return;
    setSaving(true);
    try {
      const { auditId } = await mockApi.cancelOccurrence(
        cancellingOcc.id,
        cancelReason.trim() || undefined
      );
      showToast('Atividade cancelada somente neste dia.', 'success', auditId);
      setCancellingOcc(null);
      setCancelReason('');
    } catch (err) {
      showToast(err instanceof MockApiError ? err.message : 'Erro ao cancelar.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (occ: ComputedOccurrence) => {
    setEditingOcc(occ);
    setEditStart(occ.startTime);
    setEditEnd(occ.endTime);
    setEditScope('single');
  };

  const handleSaveEdit = async () => {
    if (!editingOcc) return;
    setSaving(true);
    try {
      const { auditId } = await mockApi.updateOccurrence({
        occurrenceId: editingOcc.id,
        scope: editingOcc.recurringEventId ? editScope : 'single',
        startTime: editStart,
        endTime: editEnd,
      });
      showToast(
        editScope === 'future'
          ? 'Horário alterado para este dia e para os próximos.'
          : 'Horário alterado somente neste dia.',
        'success',
        auditId
      );
      setEditingOcc(null);
    } catch (err) {
      showToast(err instanceof MockApiError ? err.message : 'Erro ao alterar horário.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const goPrev = () => {
    setSelectedDay('');
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goNext = () => {
    setSelectedDay('');
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1B3B6F]">
          Calendário da Secretaria
        </h1>
        <p className="text-lg text-[#4B5565] mt-1">
          Escolha uma atividade para alterar o horário ou cancelar somente aquele dia.
        </p>
      </div>

      {creating ? (
        <SingleOccurrenceForm
          initialDate={selectedDay && selectedDay >= todayKey ? selectedDay : todayKey}
          onDone={(createdDate) => {
            setCreating(false);
            if (createdDate) {
              const [y, m] = createdDate.split('-').map(Number);
              if (y && m) {
                setYear(y);
                setMonth(m);
              }
              setSelectedDay(createdDate);
            }
          }}
        />
      ) : (
        <button
          type="button"
          disabled={!isOnline}
          onClick={() => {
            setEditingOcc(null);
            setCancellingOcc(null);
            setCreating(true);
          }}
          className="w-full sm:w-auto inline-flex min-h-[60px] items-center justify-center gap-2 rounded-2xl bg-[#1B3B6F] px-6 py-3 text-lg font-bold text-white hover:bg-[#132B52] disabled:opacity-50"
        >
          <Plus className="h-6 w-6" aria-hidden="true" />
          <span>Cadastrar missa ou atividade em outro dia ou horário</span>
        </button>
      )}

      {/* Month Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E3DDD1] bg-white p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Mês anterior"
            className="min-h-[48px] min-w-[48px] rounded-xl border border-[#E3DDD1] inline-flex items-center justify-center"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="font-heading text-2xl font-bold text-[#1B3B6F] px-2">
            {capitalize(MONTH_NAMES_FULL[month - 1] ?? '')} de {year}
          </span>
          <button
            type="button"
            onClick={goNext}
            aria-label="Próximo mês"
            className="min-h-[48px] min-w-[48px] rounded-xl border border-[#E3DDD1] inline-flex items-center justify-center"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label="Filtrar por um dia específico"
            value={selectedDay}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedDay(val);
              if (val) {
                const [y, m] = val.split('-').map(Number);
                if (y && m) {
                  setYear(y);
                  setMonth(m);
                }
              }
            }}
            className="min-h-[48px] rounded-xl border border-[#C9C0B1] px-3 text-base"
          />
          {selectedDay && (
            <button
              type="button"
              onClick={() => setSelectedDay('')}
              className="min-h-[48px] rounded-xl border border-[#E3DDD1] px-4 py-2 text-base font-semibold text-[#1B3B6F]"
            >
              Ver mês todo
            </button>
          )}
        </div>
      </div>

      {/* Inline Cancel Confirmation Box */}
      {cancellingOcc && (
        <section className="rounded-3xl border-2 border-rose-500 bg-rose-50 p-6 space-y-4">
          <h2 className="font-heading text-2xl font-bold text-rose-950">
            Cancelar "{cancellingOcc.title}" do dia {formatFullDateBr(cancellingOcc.date)}?
          </h2>
          <p className="text-base text-rose-900">
            Somente este dia será cancelado. Os próximos dias da programação continuam iguais.
          </p>
          <label className="block space-y-1">
            <span className="text-base font-semibold text-rose-950">Motivo (opcional)</span>
            <input
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Ex.: Reunião paroquial"
              className="w-full min-h-[52px] rounded-xl border border-rose-300 bg-white px-4 text-lg"
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={saving || !isOnline}
              onClick={() => void handleConfirmCancel()}
              className="min-h-[56px] rounded-2xl bg-rose-700 px-6 py-3 text-lg font-bold text-white hover:bg-rose-800"
            >
              Confirmar cancelamento deste dia
            </button>
            <button
              type="button"
              onClick={() => setCancellingOcc(null)}
              className="min-h-[56px] rounded-2xl border border-rose-300 bg-white px-6 py-3 text-lg font-semibold text-rose-950"
            >
              Voltar
            </button>
          </div>
        </section>
      )}

      {/* Inline Edit Box (Single vs Future) */}
      {editingOcc && (
        <section className="rounded-3xl border-2 border-[#1B3B6F] bg-white p-6 space-y-5">
          <h2 className="font-heading text-2xl font-bold text-[#1B3B6F]">
            Alterar horário — {editingOcc.title}
          </h2>
          <p className="text-base text-[#4B5565]">{capitalize(formatFullDateBr(editingOcc.date))}</p>

          <div className="grid grid-cols-2 gap-4">
            <label className="block space-y-1">
              <span className="text-base font-bold">Novo início</span>
              <input
                type="time"
                value={editStart}
                onChange={(e) => setEditStart(e.target.value)}
                className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-3 text-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-base font-bold">Novo término</span>
              <input
                type="time"
                value={editEnd}
                onChange={(e) => setEditEnd(e.target.value)}
                className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-3 text-lg"
              />
            </label>
          </div>

          {editingOcc.recurringEventId && (
            <fieldset className="space-y-2.5">
              <legend className="text-lg font-bold text-[#1D2430]">
                Esta mudança vale para quais dias?
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  aria-pressed={editScope === 'single'}
                  onClick={() => setEditScope('single')}
                  className={`min-h-[60px] rounded-2xl border-2 p-4 text-left font-bold text-base ${
                    editScope === 'single'
                      ? 'border-[#1B3B6F] bg-[#E9EFF7] text-[#1B3B6F]'
                      : 'border-[#E3DDD1] bg-white text-[#1D2430]'
                  }`}
                >
                  Alterar somente este dia
                </button>
                <button
                  type="button"
                  aria-pressed={editScope === 'future'}
                  onClick={() => setEditScope('future')}
                  className={`min-h-[60px] rounded-2xl border-2 p-4 text-left font-bold text-base ${
                    editScope === 'future'
                      ? 'border-[#1B3B6F] bg-[#E9EFF7] text-[#1B3B6F]'
                      : 'border-[#E3DDD1] bg-white text-[#1D2430]'
                  }`}
                >
                  Alterar também os próximos dias da programação
                </button>
              </div>
            </fieldset>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={saving || !isOnline}
              onClick={() => void handleSaveEdit()}
              className="min-h-[56px] rounded-2xl bg-[#1B3B6F] px-6 py-3 text-lg font-bold text-white hover:bg-[#132B52]"
            >
              Salvar novo horário
            </button>
            <button
              type="button"
              onClick={() => setEditingOcc(null)}
              className="min-h-[56px] rounded-2xl border border-[#E3DDD1] px-6 py-3 text-lg font-semibold text-[#4B5565]"
            >
              Voltar
            </button>
          </div>
        </section>
      )}

      {/* Occurrences List */}
      <div className="space-y-6">
        {groupedByDay.length === 0 ? (
          <div className="rounded-2xl border border-[#E3DDD1] bg-white p-6 text-lg text-[#4B5565]">
            Nenhuma atividade encontrada para o período selecionado.
          </div>
        ) : (
          groupedByDay.map(([dateKey, dayEvents]) => (
            <section key={dateKey} className="space-y-3">
              <h2 className="font-heading text-2xl font-bold text-[#1B3B6F] border-b border-[#E3DDD1] pb-1">
                {capitalize(formatFullDateBr(dateKey))}
              </h2>
              <div className="space-y-3">
                {dayEvents.map((occ) => (
                  <article
                    key={occ.id}
                    className="rounded-2xl border border-[#E3DDD1] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-base font-bold text-[#1B3B6F]">
                        {formatTimeBr(occ.startTime)} às {formatTimeBr(occ.endTime)}
                      </p>
                      <h3
                        className={`text-xl font-bold ${
                          occ.effectiveStatus === 'cancelada'
                            ? 'line-through text-[#4B5565]'
                            : 'text-[#1D2430]'
                        }`}
                      >
                        {occ.title}
                      </h3>
                      <p className="text-base text-[#4B5565]">{occ.location}</p>
                      <OccurrenceStatusBadge occurrence={occ} />
                    </div>

                    {occ.effectiveStatus !== 'encerrada' && (
                      <div className="flex flex-wrap gap-2">
                        {occ.category === 'confissao' && (
                          <Link
                            to={`/secretaria/confirmar/${encodeURIComponent(occ.id)}`}
                            className="inline-flex min-h-[48px] items-center rounded-xl bg-[#1B3B6F] px-4 py-2 text-base font-bold text-white"
                          >
                            Confirmar
                          </Link>
                        )}
                        {occ.effectiveStatus !== 'cancelada' && (
                          <>
                            <button
                              type="button"
                              disabled={!isOnline}
                              onClick={() => openEdit(occ)}
                              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#E3DDD1] px-4 py-2 text-base font-semibold text-[#1B3B6F] hover:bg-[#FAF8F3] disabled:opacity-50"
                            >
                              <Edit3 className="h-4 w-4" aria-hidden="true" />
                              <span>Alterar horário</span>
                            </button>
                            <button
                              type="button"
                              disabled={!isOnline}
                              onClick={() => {
                                setCancellingOcc(occ);
                                setCancelReason('');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-rose-200 px-4 py-2 text-base font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50"
                            >
                              <XCircle className="h-4 w-4" aria-hidden="true" />
                              <span>Cancelar</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
