import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Clock, DoorClosed, DoorOpen, RotateCcw } from 'lucide-react';
import type { OpeningStatusSummary } from '../../domain/models';
import {
  addDaysToDateKey,
  fromBahiaDateTime,
  toBahiaDateKey,
  toBahiaIso,
} from '../../domain/dateUtils';
import { mockApi, MockApiError } from '../../services/mockApi';
import { useCathedral } from '../../services/CathedralContext';
import { OpeningStatusBadge } from '../../components/StatusBadges';

type DurationChoice = 'meio_dia' | 'fim_tarde' | 'amanha' | 'personalizado';

export function AdminOpeningPage() {
  const { isOnline, revision, showToast } = useCathedral();
  const navigate = useNavigate();

  const [openingStatus, setOpeningStatus] = useState<OpeningStatusSummary | null>(null);
  const [nowIso, setNowIso] = useState<string>('');
  const [showCloseFlow, setShowCloseFlow] = useState(false);
  const [duration, setDuration] = useState<DurationChoice>('fim_tarde');
  const [customDate, setCustomDate] = useState('');
  const [customTime, setCustomTime] = useState('18:00');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    mockApi.getAdminDashboard().then((res) => {
      if (!active) return;
      setOpeningStatus(res.openingStatus);
      setNowIso(res.nowIso);
      const todayKey = toBahiaDateKey(new Date(res.nowIso));
      setCustomDate((prev) => prev || todayKey);
    });
    return () => {
      active = false;
    };
  }, [revision]);

  const computeExpiresAt = (): string | undefined => {
    const now = nowIso ? new Date(nowIso) : new Date();
    const todayKey = toBahiaDateKey(now);

    if (duration === 'meio_dia') {
      const noon = fromBahiaDateTime(todayKey, '12:00');
      if (noon.getTime() <= now.getTime()) {
        return toBahiaIso(fromBahiaDateTime(addDaysToDateKey(todayKey, 1), '12:00'));
      }
      return toBahiaIso(noon);
    }
    if (duration === 'fim_tarde') {
      const evening = fromBahiaDateTime(todayKey, '18:00');
      if (evening.getTime() <= now.getTime()) {
        return toBahiaIso(fromBahiaDateTime(addDaysToDateKey(todayKey, 1), '18:00'));
      }
      return toBahiaIso(evening);
    }
    if (duration === 'amanha') {
      return toBahiaIso(fromBahiaDateTime(addDaysToDateKey(todayKey, 1), '07:00'));
    }
    if (customDate && customTime) {
      return toBahiaIso(fromBahiaDateTime(customDate, customTime));
    }
    return undefined;
  };

  const handleConfirmOpen = async () => {
    setSaving(true);
    try {
      const now = nowIso ? new Date(nowIso) : new Date();
      const todayKey = toBahiaDateKey(now);
      const endOfDay = toBahiaIso(fromBahiaDateTime(todayKey, '23:59'));
      const { auditId } = await mockApi.updateOpeningStatus({
        kind: 'confirmed_open',
        expiresAt: endOfDay,
      });
      showToast('Informação publicada com sucesso.', 'success', auditId);
      setShowCloseFlow(false);
    } catch (err) {
      showToast(
        err instanceof MockApiError ? err.message : 'Não foi possível publicar agora.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleFollowSchedule = async () => {
    setSaving(true);
    try {
      const { auditId } = await mockApi.updateOpeningStatus({
        kind: 'follow_schedule',
      });
      showToast('A Catedral voltou a seguir o horário habitual.', 'success', auditId);
      setShowCloseFlow(false);
    } catch (err) {
      showToast(
        err instanceof MockApiError ? err.message : 'Não foi possível publicar agora.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePublishClose = async () => {
    setSaving(true);
    try {
      const expiresAt = computeExpiresAt();
      const { auditId } = await mockApi.updateOpeningStatus({
        kind: 'exceptional_closed',
        expiresAt,
        reason: reason.trim() || undefined,
      });
      showToast('Fechamento publicado com sucesso.', 'success', auditId);
      setShowCloseFlow(false);
      setReason('');
      navigate('/secretaria');
    } catch (err) {
      showToast(
        err instanceof MockApiError ? err.message : 'Não foi possível publicar agora.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1B3B6F]">
          A Catedral está aberta?
        </h1>
        <p className="text-lg text-[#4B5565] mt-1">
          Escolha uma das opções abaixo. A página dos fiéis é atualizada na hora.
        </p>
      </div>

      {openingStatus && (
        <div className="rounded-2xl border border-[#E3DDD1] bg-white p-5 space-y-2">
          <p className="text-sm font-semibold text-[#4B5565]">Como aparece agora para os fiéis:</p>
          <OpeningStatusBadge status={openingStatus.status} large />
          <p className="text-base text-[#1D2430]">{openingStatus.description}</p>
        </div>
      )}

      {/* Three Primary Actions */}
      <div className="grid grid-cols-1 gap-4">
        <button
          type="button"
          disabled={saving || !isOnline}
          onClick={() => void handleConfirmOpen()}
          className="min-h-[76px] rounded-2xl border-2 border-emerald-600 bg-emerald-700 px-6 py-4 text-left text-white hover:bg-emerald-800 disabled:opacity-50 flex items-center gap-4 shadow-xs"
        >
          <DoorOpen className="h-9 w-9 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold">A Catedral está aberta</p>
            <p className="text-base text-emerald-100">
              Confirmar abertura agora pela secretaria
            </p>
          </div>
        </button>

        <button
          type="button"
          disabled={saving || !isOnline}
          onClick={() => setShowCloseFlow(true)}
          className="min-h-[76px] rounded-2xl border-2 border-amber-600 bg-amber-50 px-6 py-4 text-left text-amber-950 hover:bg-amber-100 disabled:opacity-50 flex items-center gap-4"
        >
          <DoorClosed className="h-9 w-9 shrink-0 text-amber-800" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold">A Catedral está fechada</p>
            <p className="text-base text-amber-900">
              Informar fechamento excepcional e até quando
            </p>
          </div>
        </button>

        <button
          type="button"
          disabled={saving || !isOnline}
          onClick={() => void handleFollowSchedule()}
          className="min-h-[72px] rounded-2xl border-2 border-[#E3DDD1] bg-white px-6 py-4 text-left text-[#1B3B6F] hover:bg-[#E9EFF7] disabled:opacity-50 flex items-center gap-4"
        >
          <RotateCcw className="h-8 w-8 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xl font-bold">Seguir horário habitual</p>
            <p className="text-base text-[#4B5565]">
              Remover aviso manual e voltar à programação normal
            </p>
          </div>
        </button>
      </div>

      {/* Exceptional Closure Form */}
      {showCloseFlow && (
        <section
          aria-labelledby="heading-fechamento"
          className="rounded-3xl border-2 border-[#1B3B6F] bg-white p-6 space-y-5 shadow-sm"
        >
          <div className="flex items-center gap-2 text-[#1B3B6F]">
            <Clock className="h-6 w-6 shrink-0" aria-hidden="true" />
            <h2 id="heading-fechamento" className="font-heading text-2xl font-bold">
              Até quando ficará fechada?
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                { id: 'meio_dia', label: 'Até o meio-dia' },
                { id: 'fim_tarde', label: 'Até o fim da tarde' },
                { id: 'amanha', label: 'Até amanhã' },
                { id: 'personalizado', label: 'Escolher horário' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={duration === opt.id}
                onClick={() => setDuration(opt.id)}
                className={`min-h-[56px] rounded-xl border-2 px-4 py-3 text-lg font-bold transition-colors ${
                  duration === opt.id
                    ? 'border-[#1B3B6F] bg-[#1B3B6F] text-white'
                    : 'border-[#E3DDD1] bg-[#FAF8F3] text-[#1D2430] hover:border-[#1B3B6F]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {duration === 'personalizado' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl bg-[#FAF8F3] p-4 border border-[#E3DDD1]">
              <label className="block space-y-1">
                <span className="text-base font-semibold">Dia</span>
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] bg-white px-3.5 text-lg"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-base font-semibold">Horário</span>
                <input
                  type="time"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] bg-white px-3.5 text-lg"
                />
              </label>
            </div>
          )}

          <label className="block space-y-1.5">
            <span className="text-base font-semibold text-[#1D2430]">
              Motivo (opcional)
            </span>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex.: Limpeza interna, manutenção elétrica..."
              className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] bg-white px-4 text-lg"
            />
          </label>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={saving || !isOnline}
              onClick={() => void handlePublishClose()}
              className="flex-1 min-h-[60px] rounded-2xl bg-[#1B3B6F] px-6 py-3 text-lg font-bold text-white hover:bg-[#132B52] disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              <span>{saving ? 'Publicando...' : 'Publicar fechamento'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCloseFlow(false)}
              className="min-h-[60px] rounded-2xl border border-[#E3DDD1] px-6 py-3 text-lg font-semibold text-[#4B5565] hover:bg-[#FAF8F3]"
            >
              Cancelar
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
