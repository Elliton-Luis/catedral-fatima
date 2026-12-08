import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, CheckCircle2, Clock, HelpCircle, UserX, XCircle } from 'lucide-react';
import type { ComputedOccurrence, Priest } from '../../domain/models';
import {
  formatRelativeDayLabel,
  formatTimeBr,
  formatTimeRangeBr,
  toBahiaDateKey,
} from '../../domain/dateUtils';
import { formatPriestName } from '../../domain/rules';
import { mockApi, MockApiError } from '../../services/mockApi';
import { useCathedral } from '../../services/CathedralContext';

export function AdminConfessionConfirmPage() {
  const { occurrenceId } = useParams<{ occurrenceId: string }>();
  const { isOnline, showToast } = useCathedral();
  const navigate = useNavigate();

  const [occurrence, setOccurrence] = useState<ComputedOccurrence | null>(null);
  const [todayKey, setTodayKey] = useState('');
  const [priests, setPriests] = useState<Priest[]>([]);
  const [loading, setLoading] = useState(true);

  const [decision, setDecision] = useState<'yes' | 'no' | 'unsure' | null>(null);
  const [selectedPriestIds, setSelectedPriestIds] = useState<string[]>([]);
  const [priestPending, setPriestPending] = useState(false);
  const [editTime, setEditTime] = useState(false);
  const [startTime, setStartTime] = useState('15:00');
  const [endTime, setEndTime] = useState('17:00');
  const [cancellationReason, setCancellationReason] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const decodedId = occurrenceId ? decodeURIComponent(occurrenceId) : '';
    Promise.all([mockApi.getAdminDashboard(), mockApi.getPriests()])
      .then(async ([dash, priestList]) => {
        if (!active) return;
        const now = new Date(dash.nowIso);
        setTodayKey(toBahiaDateKey(now));
        setPriests(priestList.filter((p) => p.active));

        let found =
          dash.pendingConfirmations.find((o) => o.id === decodedId) ??
          dash.todayOccurrences.find((o) => o.id === decodedId);

        if (!found) {
          // Load month occurrences as fallback
          const cal = await mockApi.getCalendarMonth(now.getFullYear(), now.getMonth() + 1);
          found = cal.occurrences.find((o) => o.id === decodedId);
        }

        if (found) {
          setOccurrence(found);
          setSelectedPriestIds(found.priestIds);
          setPriestPending(Boolean(found.priestPending));
          setStartTime(found.startTime);
          setEndTime(found.endTime);
          setNotes(found.notes ?? '');
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [occurrenceId]);

  const togglePriest = (id: string) => {
    setPriestPending(false);
    setSelectedPriestIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePublish = async () => {
    if (!occurrence || !decision) return;
    setSaving(true);
    try {
      const { auditId } = await mockApi.confirmConfessionOccurrence({
        occurrenceId: occurrence.id,
        decision,
        priestIds: decision === 'yes' ? selectedPriestIds : [],
        priestPending: decision === 'yes' ? priestPending || selectedPriestIds.length === 0 : false,
        startTime: editTime ? startTime : occurrence.startTime,
        endTime: editTime ? endTime : occurrence.endTime,
        notes: notes.trim() || undefined,
        cancellationReason: decision === 'no' ? cancellationReason.trim() || undefined : undefined,
      });

      const msg =
        decision === 'yes'
          ? 'Informação publicada com sucesso.'
          : decision === 'no'
            ? 'Cancelamento publicado com sucesso.'
            : 'Mantido como pendente de confirmação.';
      showToast(msg, 'success', auditId);
      navigate('/secretaria');
    } catch (err) {
      showToast(
        err instanceof MockApiError ? err.message : 'Não foi possível salvar agora.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-64 rounded-2xl bg-[#F3EFE6] animate-pulse" />;
  }

  if (!occurrence) {
    return (
      <div className="rounded-2xl border border-[#E3DDD1] bg-white p-6 space-y-4">
        <p className="text-xl font-bold text-[#1B3B6F]">Atividade não encontrada.</p>
        <button
          type="button"
          onClick={() => navigate('/secretaria')}
          className="min-h-[52px] rounded-xl bg-[#1B3B6F] px-5 py-2.5 text-lg font-bold text-white"
        >
          Voltar ao início
        </button>
      </div>
    );
  }

  const relativeDay = formatRelativeDayLabel(occurrence.date, todayKey);
  const selectedPriestsLabels = priests
    .filter((p) => selectedPriestIds.includes(p.id))
    .map(formatPriestName);

  return (
    <div className="space-y-6">
      {/* Clear Question Prompt */}
      <section className="rounded-3xl border-2 border-[#C5A059] bg-[#FBF5E8] p-6 space-y-2">
        <p className="text-lg font-semibold text-[#8C6520]">
          {relativeDay}, {formatTimeRangeBr(occurrence.startTime, occurrence.endTime)}.
        </p>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1D2430]">
          Haverá confissões?
        </h1>
        <p className="text-base text-[#4B5565]">
          Esta resposta altera somente este dia, sem mudar os horários habituais da semana.
        </p>
      </section>

      {/* 3 Large Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          aria-pressed={decision === 'yes'}
          onClick={() => setDecision('yes')}
          className={`min-h-[84px] rounded-2xl border-2 p-4 text-center flex flex-col items-center justify-center gap-2 transition-colors ${
            decision === 'yes'
              ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm'
              : 'border-emerald-300 bg-white text-emerald-950 hover:bg-emerald-50'
          }`}
        >
          <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          <span className="text-xl font-bold">Sim, haverá</span>
        </button>

        <button
          type="button"
          aria-pressed={decision === 'no'}
          onClick={() => setDecision('no')}
          className={`min-h-[84px] rounded-2xl border-2 p-4 text-center flex flex-col items-center justify-center gap-2 transition-colors ${
            decision === 'no'
              ? 'border-rose-700 bg-rose-700 text-white shadow-sm'
              : 'border-rose-300 bg-white text-rose-950 hover:bg-rose-50'
          }`}
        >
          <XCircle className="h-8 w-8" aria-hidden="true" />
          <span className="text-xl font-bold">Não haverá</span>
        </button>

        <button
          type="button"
          aria-pressed={decision === 'unsure'}
          onClick={() => setDecision('unsure')}
          className={`min-h-[84px] rounded-2xl border-2 p-4 text-center flex flex-col items-center justify-center gap-2 transition-colors ${
            decision === 'unsure'
              ? 'border-[#1B3B6F] bg-[#1B3B6F] text-white shadow-sm'
              : 'border-[#E3DDD1] bg-white text-[#1D2430] hover:bg-[#FAF8F3]'
          }`}
        >
          <HelpCircle className="h-8 w-8" aria-hidden="true" />
          <span className="text-xl font-bold">Ainda não sabemos</span>
        </button>
      </div>

      {/* YES flow: Priest visual selector + optional time change + summary */}
      {decision === 'yes' && (
        <section className="rounded-3xl border border-[#E3DDD1] bg-white p-6 space-y-6">
          <div className="space-y-3">
            <h2 className="font-heading text-2xl font-bold text-[#1B3B6F]">
              Qual sacerdote vai atender?
            </h2>
            <p className="text-base text-[#4B5565]">
              Toque em um ou mais nomes abaixo.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {priests.map((priest) => {
                const selected = selectedPriestIds.includes(priest.id);
                return (
                  <button
                    key={priest.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => togglePriest(priest.id)}
                    className={`min-h-[68px] rounded-2xl border-2 p-4 flex items-center justify-between gap-3 text-left transition-colors ${
                      selected
                        ? 'border-[#1B3B6F] bg-[#E9EFF7] text-[#1B3B6F]'
                        : 'border-[#E3DDD1] bg-white text-[#1D2430] hover:bg-[#FAF8F3]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`h-11 w-11 rounded-full flex items-center justify-center font-bold text-base shrink-0 ${
                          selected ? 'bg-[#1B3B6F] text-white' : 'bg-[#F3EFE6] text-[#1B3B6F]'
                        }`}
                      >
                        {priest.initials}
                      </span>
                      <span className="text-lg font-bold">{formatPriestName(priest)}</span>
                    </div>
                    {selected && <Check className="h-6 w-6 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}

              <button
                type="button"
                aria-pressed={priestPending}
                onClick={() => {
                  setPriestPending(true);
                  setSelectedPriestIds([]);
                }}
                className={`min-h-[68px] rounded-2xl border-2 p-4 flex items-center justify-between gap-3 text-left transition-colors ${
                  priestPending
                    ? 'border-[#A67C2E] bg-[#FBF5E8] text-[#6E4F16]'
                    : 'border-[#E3DDD1] bg-white text-[#4B5565] hover:bg-[#FAF8F3]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <UserX className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <span className="text-lg font-semibold">Sacerdote ainda não definido</span>
                </div>
                {priestPending && <Check className="h-6 w-6 shrink-0" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {/* Optional exceptional time change */}
          <div className="pt-2 border-t border-[#ECE6DA] space-y-3">
            <button
              type="button"
              onClick={() => setEditTime((v) => !v)}
              className="inline-flex min-h-[48px] items-center gap-2 text-base font-bold text-[#1B3B6F] underline underline-offset-4"
            >
              <Clock className="h-5 w-5" aria-hidden="true" />
              <span>
                {editTime
                  ? 'Manter o horário habitual'
                  : 'Precisa mudar o horário só neste dia?'}
              </span>
            </button>

            {editTime && (
              <div className="grid grid-cols-2 gap-4 rounded-2xl bg-[#FAF8F3] p-4 border border-[#E3DDD1]">
                <label className="block space-y-1">
                  <span className="text-base font-semibold">Início</span>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] bg-white px-3 text-lg"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-base font-semibold">Término</span>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] bg-white px-3 text-lg"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Summary before publishing */}
          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 p-5 space-y-1.5">
            <p className="text-sm font-bold uppercase tracking-wide text-emerald-900">
              Resumo antes de publicar
            </p>
            <p className="text-lg font-bold text-[#1D2430]">
              Confissões confirmadas — {relativeDay},{' '}
              {formatTimeBr(editTime ? startTime : occurrence.startTime)} às{' '}
              {formatTimeBr(editTime ? endTime : occurrence.endTime)}
            </p>
            <p className="text-base text-[#1D2430]">
              Responsável:{' '}
              <strong>
                {selectedPriestsLabels.length > 0
                  ? selectedPriestsLabels.join(', ')
                  : 'A definir'}
              </strong>
            </p>
          </div>

          <button
            type="button"
            disabled={saving || !isOnline}
            onClick={() => void handlePublish()}
            className="w-full min-h-[64px] rounded-2xl bg-[#1B3B6F] px-6 py-4 text-xl font-bold text-white hover:bg-[#132B52] disabled:opacity-50"
          >
            {saving ? 'Publicando...' : 'Publicar confirmação'}
          </button>
        </section>
      )}

      {/* NO flow */}
      {decision === 'no' && (
        <section className="rounded-3xl border border-rose-200 bg-white p-6 space-y-5">
          <h2 className="font-heading text-2xl font-bold text-rose-900">
            Informar que não haverá confissões neste dia
          </h2>
          <label className="block space-y-1.5">
            <span className="text-base font-semibold">Motivo para os fiéis (opcional)</span>
            <input
              type="text"
              value={cancellationReason}
              onChange={(e) => setCancellationReason(e.target.value)}
              placeholder="Ex.: Os padres estarão em reunião diocesana."
              className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-4 text-lg"
            />
          </label>
          <button
            type="button"
            disabled={saving || !isOnline}
            onClick={() => void handlePublish()}
            className="w-full min-h-[64px] rounded-2xl bg-rose-700 px-6 py-4 text-xl font-bold text-white hover:bg-rose-800 disabled:opacity-50"
          >
            {saving ? 'Publicando...' : 'Confirmar cancelamento só deste dia'}
          </button>
        </section>
      )}

      {/* UNSURE flow */}
      {decision === 'unsure' && (
        <section className="rounded-3xl border border-[#E3DDD1] bg-white p-6 space-y-4">
          <p className="text-lg text-[#1D2430]">
            Tudo bem. As confissões continuarão aparecendo como{' '}
            <strong>aguardando confirmação</strong> para os fiéis, e voltaremos a lembrar você
            depois.
          </p>
          <button
            type="button"
            disabled={saving || !isOnline}
            onClick={() => void handlePublish()}
            className="w-full min-h-[60px] rounded-2xl bg-[#1B3B6F] px-6 py-3.5 text-lg font-bold text-white hover:bg-[#132B52] disabled:opacity-50"
          >
            Manter pendente e voltar
          </button>
        </section>
      )}
    </div>
  );
}
