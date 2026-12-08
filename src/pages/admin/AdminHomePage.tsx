import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  DoorClosed,
  DoorOpen,
  HelpCircle,
  History,
  Megaphone,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Users,
  XCircle,
} from 'lucide-react';
import type { AdminDashboardData, ComputedOccurrence } from '../../domain/models';
import {
  addDaysToDateKey,
  capitalize,
  formatFullDateBr,
  formatGreeting,
  formatRelativeDayLabel,
  formatTimeBr,
  formatTimeRangeBr,
  fromBahiaDateTime,
  toBahiaDateKey,
  toBahiaIso,
} from '../../domain/dateUtils';
import { mockApi, MockApiError } from '../../services/mockApi';
import { useCathedral } from '../../services/CathedralContext';
import { OccurrenceStatusBadge, OpeningStatusBadge } from '../../components/StatusBadges';

type CloseDuration = 'meio_dia' | 'fim_tarde' | 'amanha';

export function AdminHomePage() {
  const { session, isOnline, revision, showToast } = useCathedral();
  const navigate = useNavigate();

  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Inline quick-close drawer right on home screen
  const [showQuickClose, setShowQuickClose] = useState(false);
  const [closeDuration, setCloseDuration] = useState<CloseDuration>('fim_tarde');
  const [closeReason, setCloseReason] = useState('');

  useEffect(() => {
    let active = true;
    setError(null);
    mockApi
      .getAdminDashboard()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof MockApiError
              ? err.message
              : 'Não foi possível carregar os dados da secretaria.'
          );
        }
      });
    return () => {
      active = false;
    };
  }, [revision]);

  const handleQuickConfession = async (
    occ: ComputedOccurrence,
    decision: 'yes' | 'no' | 'unsure'
  ) => {
    setBusyId(occ.id);
    try {
      const defaultPriests =
        occ.priestIds.length > 0
          ? occ.priestIds
          : data?.priests[0]
            ? [data.priests[0].id]
            : [];

      const { auditId } = await mockApi.confirmConfessionOccurrence({
        occurrenceId: occ.id,
        decision,
        priestIds: decision === 'yes' ? defaultPriests : [],
        priestPending: false,
      });

      const msg =
        decision === 'yes'
          ? 'Confirmado: vai ter confissões.'
          : decision === 'no'
            ? 'Publicado: não vai ter confissões neste horário.'
            : 'Mantido como incerto (aguardando confirmação).';

      showToast(msg, 'success', auditId);
    } catch (err) {
      showToast(
        err instanceof MockApiError ? err.message : 'Não foi possível salvar agora.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickOpen = async () => {
    if (!data) return;
    setBusyId('opening');
    try {
      const todayKey = toBahiaDateKey(new Date(data.nowIso));
      const { auditId } = await mockApi.updateOpeningStatus({
        kind: 'confirmed_open',
        expiresAt: toBahiaIso(fromBahiaDateTime(todayKey, '23:59')),
      });
      showToast('Confirmado: a Catedral está aberta.', 'success', auditId);
      setShowQuickClose(false);
    } catch (err) {
      showToast(
        err instanceof MockApiError ? err.message : 'Não foi possível publicar agora.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickFollowSchedule = async () => {
    setBusyId('opening');
    try {
      const { auditId } = await mockApi.updateOpeningStatus({
        kind: 'follow_schedule',
      });
      showToast('Voltando ao horário normal da Catedral.', 'success', auditId);
      setShowQuickClose(false);
    } catch (err) {
      showToast(
        err instanceof MockApiError ? err.message : 'Não foi possível publicar agora.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickPublishClose = async () => {
    if (!data) return;
    setBusyId('opening');
    try {
      const now = new Date(data.nowIso);
      const todayKey = toBahiaDateKey(now);
      let expiresAt: string;

      if (closeDuration === 'meio_dia') {
        const noon = fromBahiaDateTime(todayKey, '12:00');
        expiresAt =
          noon.getTime() <= now.getTime()
            ? toBahiaIso(fromBahiaDateTime(addDaysToDateKey(todayKey, 1), '12:00'))
            : toBahiaIso(noon);
      } else if (closeDuration === 'fim_tarde') {
        const evening = fromBahiaDateTime(todayKey, '18:00');
        expiresAt =
          evening.getTime() <= now.getTime()
            ? toBahiaIso(fromBahiaDateTime(addDaysToDateKey(todayKey, 1), '18:00'))
            : toBahiaIso(evening);
      } else {
        expiresAt = toBahiaIso(fromBahiaDateTime(addDaysToDateKey(todayKey, 1), '07:00'));
      }

      const { auditId } = await mockApi.updateOpeningStatus({
        kind: 'exceptional_closed',
        expiresAt,
        reason: closeReason.trim() || undefined,
      });
      showToast('Fechamento publicado com sucesso.', 'success', auditId);
      setShowQuickClose(false);
      setCloseReason('');
    } catch (err) {
      showToast(
        err instanceof MockApiError ? err.message : 'Não foi possível publicar agora.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-300 bg-rose-50 p-6 space-y-3">
        <p className="text-lg font-bold text-rose-950">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-[48px] rounded-xl bg-[#1B3B6F] px-5 py-2.5 text-base font-semibold text-white"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (!data) {
    return <div className="h-64 rounded-2xl bg-[#F3EFE6] animate-pulse" />;
  }

  const nowDate = new Date(data.nowIso);
  const todayKey = toBahiaDateKey(nowDate);
  const greeting = formatGreeting(nowDate);

  return (
    <div className="space-y-7">
      {/* Greeting & Date */}
      <section className="space-y-1">
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1B3B6F]">
          {greeting}, {session?.userName}
        </h1>
        <p className="text-lg text-[#3D4654]">{capitalize(formatFullDateBr(todayKey))}</p>
      </section>

      {/* Pending Confirmations — DIRECT 4 BUTTONS (Vai ter / Não vai ter / Incerto / Outra) */}
      <section
        aria-labelledby="heading-pendencias"
        className={`rounded-3xl border-2 p-5 sm:p-6 space-y-4 ${
          data.pendingConfirmations.length > 0
            ? 'border-[#C5A059] bg-[#FBF5E8]'
            : 'border-emerald-200 bg-emerald-50/70'
        }`}
      >
        <div className="flex items-center gap-2.5">
          {data.pendingConfirmations.length > 0 ? (
            <BellRing className="h-6 w-6 text-[#A67C2E] shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-6 w-6 text-emerald-700 shrink-0" aria-hidden="true" />
          )}
          <h2 id="heading-pendencias" className="font-heading text-2xl sm:text-3xl font-bold text-[#171D26]">
            Confirmações de hoje e amanhã
          </h2>
        </div>

        {data.pendingConfirmations.length === 0 ? (
          <p className="text-lg text-emerald-950">
            Tudo confirmado para hoje e amanhã. Nenhuma pendência no momento.
          </p>
        ) : (
          <div className="space-y-4">
            {data.pendingConfirmations.map((occ) => {
              const isBusy = busyId === occ.id;
              return (
                <div
                  key={occ.id}
                  className="rounded-2xl border border-[#D4B475] bg-white p-5 space-y-4"
                >
                  <div className="space-y-1">
                    <p className="text-base font-bold text-[#8C6520]">
                      {formatRelativeDayLabel(occ.date, todayKey)},{' '}
                      {formatTimeRangeBr(occ.startTime, occ.endTime)}
                    </p>
                    <p className="text-xl font-bold text-[#171D26]">
                      {occ.title} — {occ.location}
                    </p>
                  </div>

                  {/* 4 direct action buttons */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <button
                      type="button"
                      disabled={isBusy || !isOnline}
                      onClick={() => void handleQuickConfession(occ, 'yes')}
                      className="min-h-[58px] rounded-xl bg-emerald-700 px-3 py-3 text-base sm:text-lg font-bold text-white hover:bg-emerald-800 disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>Vai ter</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy || !isOnline}
                      onClick={() => void handleQuickConfession(occ, 'no')}
                      className="min-h-[58px] rounded-xl bg-rose-700 px-3 py-3 text-base sm:text-lg font-bold text-white hover:bg-rose-800 disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                    >
                      <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>Não vai ter</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy || !isOnline}
                      onClick={() => void handleQuickConfession(occ, 'unsure')}
                      className="min-h-[58px] rounded-xl border-2 border-[#D4B475] bg-[#FBF5E8] px-3 py-3 text-base sm:text-lg font-bold text-[#6E4F16] hover:bg-[#F5E8C8] disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                    >
                      <HelpCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>Incerto</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => navigate(`/secretaria/confirmar/${encodeURIComponent(occ.id)}`)}
                      className="min-h-[58px] rounded-xl border-2 border-[#1B3B6F] bg-white px-3 py-3 text-base sm:text-lg font-bold text-[#1B3B6F] hover:bg-[#E9EFF7] disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                    >
                      <SlidersHorizontal className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>Outra</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* A Catedral está aberta? — DIRECT INLINE BUTTONS */}
      <section
        aria-labelledby="heading-aberta"
        className="rounded-3xl border border-[#E3DDD1] bg-white p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="heading-aberta" className="font-heading text-2xl sm:text-3xl font-bold text-[#1B3B6F]">
            A Catedral está aberta?
          </h2>
          <OpeningStatusBadge status={data.openingStatus.status} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            disabled={busyId === 'opening' || !isOnline}
            onClick={() => void handleQuickOpen()}
            className="min-h-[60px] rounded-xl bg-emerald-700 px-4 py-3 text-lg font-bold text-white hover:bg-emerald-800 disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            <DoorOpen className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span>Está aberta</span>
          </button>

          <button
            type="button"
            disabled={busyId === 'opening' || !isOnline}
            onClick={() => setShowQuickClose((v) => !v)}
            className="min-h-[60px] rounded-xl border-2 border-amber-500 bg-amber-50 px-4 py-3 text-lg font-bold text-amber-950 hover:bg-amber-100 disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            <DoorClosed className="h-6 w-6 shrink-0 text-amber-800" aria-hidden="true" />
            <span>Está fechada</span>
          </button>

          <button
            type="button"
            disabled={busyId === 'opening' || !isOnline}
            onClick={() => void handleQuickFollowSchedule()}
            className="min-h-[60px] rounded-xl border-2 border-[#E3DDD1] bg-[#FAF8F3] px-4 py-3 text-lg font-bold text-[#1B3B6F] hover:bg-[#E9EFF7] disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            <RotateCcw className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Horário normal</span>
          </button>
        </div>

        {showQuickClose && (
          <div className="rounded-2xl border-2 border-[#1B3B6F] bg-[#FAF8F3] p-4 space-y-4">
            <p className="text-lg font-bold text-[#1B3B6F]">Até quando ficará fechada?</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { id: 'meio_dia', label: 'Até o meio-dia' },
                  { id: 'fim_tarde', label: 'Até o fim da tarde' },
                  { id: 'amanha', label: 'Até amanhã' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={closeDuration === opt.id}
                  onClick={() => setCloseDuration(opt.id)}
                  className={`min-h-[52px] rounded-xl border-2 px-3 py-2 text-base font-bold ${
                    closeDuration === opt.id
                      ? 'border-[#1B3B6F] bg-[#1B3B6F] text-white'
                      : 'border-[#E3DDD1] bg-white text-[#171D26]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={closeReason}
              onChange={(e) => setCloseReason(e.target.value)}
              placeholder="Motivo (opcional — ex.: limpeza interna)"
              className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] bg-white px-4 text-lg"
            />

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={busyId === 'opening' || !isOnline}
                onClick={() => void handleQuickPublishClose()}
                className="flex-1 min-h-[56px] rounded-xl bg-[#1B3B6F] px-5 py-3 text-lg font-bold text-white hover:bg-[#132B52]"
              >
                Publicar fechamento
              </button>
              <Link
                to="/secretaria/funcionamento"
                className="min-h-[56px] rounded-xl border border-[#1B3B6F] bg-white px-4 py-3 text-base font-bold text-[#1B3B6F] inline-flex items-center justify-center"
              >
                Outro horário
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Main Shortcuts */}
      <section aria-label="Ações principais" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          to="/secretaria/avisos"
          className="rounded-2xl border-2 border-[#E3DDD1] bg-white p-5 hover:border-[#1B3B6F] transition-colors flex flex-col justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-[#1B3B6F]">
            <Megaphone className="h-6 w-6 shrink-0" aria-hidden="true" />
            <h2 className="font-heading text-2xl font-bold">Publicar aviso</h2>
          </div>
          <p className="text-base text-[#3D4654]">
            {data.activeAnnouncementsCount} aviso(s) no mural.
          </p>
        </Link>

        <Link
          to="/secretaria/horarios"
          className="rounded-2xl border-2 border-[#E3DDD1] bg-white p-5 hover:border-[#1B3B6F] transition-colors flex flex-col justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-[#1B3B6F]">
            <Clock className="h-6 w-6 shrink-0" aria-hidden="true" />
            <h2 className="font-heading text-2xl font-bold">Horários fixos</h2>
          </div>
          <p className="text-base text-[#3D4654]">Missas, confissões e padres.</p>
        </Link>

        <Link
          to="/secretaria/calendario"
          className="rounded-2xl border-2 border-[#E3DDD1] bg-white p-5 hover:border-[#1B3B6F] transition-colors flex flex-col justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-[#1B3B6F]">
            <Calendar className="h-6 w-6 shrink-0" aria-hidden="true" />
            <h2 className="font-heading text-2xl font-bold">Calendário</h2>
          </div>
          <p className="text-base text-[#3D4654]">Cancelar ou mudar um dia.</p>
        </Link>
      </section>

      {/* Programação de hoje */}
      <section aria-labelledby="heading-prog-hoje" className="space-y-3">
        <h2 id="heading-prog-hoje" className="font-heading text-2xl sm:text-3xl font-bold text-[#1B3B6F]">
          Programação de hoje
        </h2>

        {data.todayOccurrences.length === 0 ? (
          <div className="rounded-2xl border border-[#E3DDD1] bg-white p-5 text-base text-[#3D4654]">
            Nenhuma atividade prevista para hoje.
          </div>
        ) : (
          <ul className="divide-y divide-[#ECE6DA] rounded-2xl border border-[#E3DDD1] bg-white overflow-hidden">
            {data.todayOccurrences.map((occ) => (
              <li
                key={occ.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-base font-bold text-[#1B3B6F]">
                    {formatTimeBr(occ.startTime)} – {formatTimeBr(occ.endTime)}
                  </p>
                  <p className="text-lg font-semibold text-[#171D26]">{occ.title}</p>
                  <OccurrenceStatusBadge occurrence={occ} />
                </div>
                <Link
                  to={`/secretaria/calendario?dia=${occ.date}`}
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#E3DDD1] px-4 py-2 text-base font-semibold text-[#1B3B6F] hover:bg-[#FAF8F3]"
                >
                  Alterar ou cancelar
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Secondary Area */}
      <section aria-label="Outras opções" className="pt-4 border-t border-[#E3DDD1]">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link
            to="/secretaria/horarios?aba=sacerdotes"
            className="min-h-[56px] rounded-xl border border-[#E3DDD1] bg-white px-4 py-3 flex items-center gap-2.5 text-base font-semibold text-[#171D26] hover:bg-[#FAF8F3]"
          >
            <Users className="h-5 w-5 text-[#1B3B6F]" aria-hidden="true" />
            <span>Sacerdotes</span>
          </Link>
          <Link
            to="/secretaria/configuracoes"
            className="min-h-[56px] rounded-xl border border-[#E3DDD1] bg-white px-4 py-3 flex items-center gap-2.5 text-base font-semibold text-[#171D26] hover:bg-[#FAF8F3]"
          >
            <Settings className="h-5 w-5 text-[#1B3B6F]" aria-hidden="true" />
            <span>Configurações</span>
          </Link>
          <Link
            to="/secretaria/historico"
            className="min-h-[56px] rounded-xl border border-[#E3DDD1] bg-white px-4 py-3 flex items-center gap-2.5 text-base font-semibold text-[#171D26] hover:bg-[#FAF8F3]"
          >
            <History className="h-5 w-5 text-[#1B3B6F]" aria-hidden="true" />
            <span>Histórico e recuperação</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
