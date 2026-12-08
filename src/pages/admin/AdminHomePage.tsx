import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  DoorOpen,
  History,
  Megaphone,
  Settings,
  Users,
} from 'lucide-react';
import type { AdminDashboardData } from '../../domain/models';
import {
  capitalize,
  formatFullDateBr,
  formatGreeting,
  formatRelativeDayLabel,
  formatTimeBr,
  formatTimeRangeBr,
  toBahiaDateKey,
} from '../../domain/dateUtils';
import { mockApi, MockApiError } from '../../services/mockApi';
import { useCathedral } from '../../services/CathedralContext';
import { OccurrenceStatusBadge, OpeningStatusBadge } from '../../components/StatusBadges';

export function AdminHomePage() {
  const { session, revision } = useCathedral();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    <div className="space-y-8">
      {/* Greeting & Date */}
      <section className="space-y-1">
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1B3B6F]">
          {greeting}, {session?.userName}
        </h1>
        <p className="text-lg text-[#4B5565]">{capitalize(formatFullDateBr(todayKey))}</p>
      </section>

      {/* Pending Confirmations — ALWAYS AT THE TOP */}
      <section
        aria-labelledby="heading-pendencias"
        className={`rounded-3xl border-2 p-6 space-y-4 ${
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
          <h2 id="heading-pendencias" className="font-heading text-2xl sm:text-3xl font-bold text-[#1D2430]">
            O que precisa ser confirmado?
          </h2>
        </div>

        {data.pendingConfirmations.length === 0 ? (
          <p className="text-lg text-emerald-950">
            Tudo confirmado para hoje e amanhã. Nenhuma pendência no momento.
          </p>
        ) : (
          <div className="space-y-3">
            {data.reminders.length > 0 && (
              <div className="rounded-xl bg-white/80 border border-[#D4B475] px-4 py-3 text-base text-[#6E4F16]">
                <p className="font-semibold">Lembrete automático:</p>
                {data.reminders.map((rem) => (
                  <p key={rem.id}>{rem.title}</p>
                ))}
              </div>
            )}

            {data.pendingConfirmations.map((occ) => (
              <div
                key={occ.id}
                className="rounded-2xl border border-[#D4B475] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="text-base font-semibold text-[#8C6520]">
                    {formatRelativeDayLabel(occ.date, todayKey)},{' '}
                    {formatTimeRangeBr(occ.startTime, occ.endTime)}
                  </p>
                  <p className="text-xl font-bold text-[#1D2430]">
                    {occ.category === 'confissao' ? 'Haverá confissões?' : `Confirmar ${occ.title}?`}
                  </p>
                  <p className="text-base text-[#4B5565]">{occ.location}</p>
                </div>
                <Link
                  to={`/secretaria/confirmar/${encodeURIComponent(occ.id)}`}
                  className="inline-flex min-h-[56px] shrink-0 items-center justify-center rounded-2xl bg-[#1B3B6F] px-6 py-3 text-lg font-bold text-white hover:bg-[#132B52]"
                >
                  Responder agora
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Main Remote-Control Actions */}
      <section aria-label="Ações principais" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* A Catedral está aberta? */}
        <Link
          to="/secretaria/funcionamento"
          className="rounded-2xl border-2 border-[#E3DDD1] bg-white p-6 hover:border-[#1B3B6F] transition-colors flex flex-col justify-between gap-4 min-h-[160px]"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 text-[#1B3B6F]">
              <DoorOpen className="h-7 w-7 shrink-0" aria-hidden="true" />
              <h2 className="font-heading text-2xl font-bold">A Catedral está aberta?</h2>
            </div>
            <div>
              <OpeningStatusBadge status={data.openingStatus.status} />
            </div>
          </div>
          <span className="text-base font-bold text-[#1B3B6F] underline underline-offset-4">
            Alterar funcionamento agora
          </span>
        </Link>

        {/* Publicar aviso */}
        <Link
          to="/secretaria/avisos"
          className="rounded-2xl border-2 border-[#E3DDD1] bg-white p-6 hover:border-[#1B3B6F] transition-colors flex flex-col justify-between gap-4 min-h-[160px]"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 text-[#1B3B6F]">
              <Megaphone className="h-7 w-7 shrink-0" aria-hidden="true" />
              <h2 className="font-heading text-2xl font-bold">Publicar aviso</h2>
            </div>
            <p className="text-base text-[#4B5565]">
              {data.activeAnnouncementsCount} aviso(s) visível(is) para os fiéis.
            </p>
          </div>
          <span className="text-base font-bold text-[#1B3B6F] underline underline-offset-4">
            Escrever ou editar avisos
          </span>
        </Link>

        {/* Alterar horários */}
        <Link
          to="/secretaria/horarios"
          className="rounded-2xl border-2 border-[#E3DDD1] bg-white p-6 hover:border-[#1B3B6F] transition-colors flex flex-col justify-between gap-4 min-h-[140px]"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 text-[#1B3B6F]">
              <Clock className="h-7 w-7 shrink-0" aria-hidden="true" />
              <h2 className="font-heading text-2xl font-bold">Alterar horários</h2>
            </div>
            <p className="text-base text-[#4B5565]">
              Horários habituais da semana, missas, confissões e sacerdotes.
            </p>
          </div>
          <span className="text-base font-bold text-[#1B3B6F] underline underline-offset-4">
            Abrir horários habituais
          </span>
        </Link>

        {/* Calendário */}
        <Link
          to="/secretaria/calendario"
          className="rounded-2xl border-2 border-[#E3DDD1] bg-white p-6 hover:border-[#1B3B6F] transition-colors flex flex-col justify-between gap-4 min-h-[140px]"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 text-[#1B3B6F]">
              <Calendar className="h-7 w-7 shrink-0" aria-hidden="true" />
              <h2 className="font-heading text-2xl font-bold">Calendário</h2>
            </div>
            <p className="text-base text-[#4B5565]">
              Alterar ou cancelar uma atividade específica de qualquer dia.
            </p>
          </div>
          <span className="text-base font-bold text-[#1B3B6F] underline underline-offset-4">
            Ver calendário da secretaria
          </span>
        </Link>
      </section>

      {/* Programação de hoje */}
      <section aria-labelledby="heading-prog-hoje" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="heading-prog-hoje" className="font-heading text-2xl sm:text-3xl font-bold text-[#1B3B6F]">
            Programação de hoje
          </h2>
          <Link
            to="/secretaria/calendario"
            className="text-base font-semibold text-[#1B3B6F] underline underline-offset-4"
          >
            Ver outros dias
          </Link>
        </div>

        {data.todayOccurrences.length === 0 ? (
          <div className="rounded-2xl border border-[#E3DDD1] bg-white p-5 text-base text-[#4B5565]">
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
                  <p className="text-lg font-semibold text-[#1D2430]">{occ.title}</p>
                  <OccurrenceStatusBadge occurrence={occ} />
                </div>
                <div className="flex flex-wrap gap-2">
                  {occ.category === 'confissao' && occ.effectiveStatus !== 'encerrada' && (
                    <Link
                      to={`/secretaria/confirmar/${encodeURIComponent(occ.id)}`}
                      className="inline-flex min-h-[48px] items-center rounded-xl bg-[#1B3B6F] px-4 py-2 text-base font-semibold text-white hover:bg-[#132B52]"
                    >
                      Confirmar
                    </Link>
                  )}
                  <Link
                    to={`/secretaria/calendario?dia=${occ.date}`}
                    className="inline-flex min-h-[48px] items-center rounded-xl border border-[#E3DDD1] px-4 py-2 text-base font-semibold text-[#1B3B6F] hover:bg-[#FAF8F3]"
                  >
                    Alterar ou cancelar
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Secondary Area: Priests, Settings, History & Recovery */}
      <section aria-label="Outras opções" className="pt-4 border-t border-[#E3DDD1]">
        <p className="text-base font-semibold text-[#4B5565] mb-3">Outras opções</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link
            to="/secretaria/horarios?aba=sacerdotes"
            className="min-h-[56px] rounded-xl border border-[#E3DDD1] bg-white px-4 py-3 flex items-center gap-2.5 text-base font-semibold text-[#1D2430] hover:bg-[#FAF8F3]"
          >
            <Users className="h-5 w-5 text-[#1B3B6F]" aria-hidden="true" />
            <span>Sacerdotes</span>
          </Link>
          <Link
            to="/secretaria/configuracoes"
            className="min-h-[56px] rounded-xl border border-[#E3DDD1] bg-white px-4 py-3 flex items-center gap-2.5 text-base font-semibold text-[#1D2430] hover:bg-[#FAF8F3]"
          >
            <Settings className="h-5 w-5 text-[#1B3B6F]" aria-hidden="true" />
            <span>Configurações</span>
          </Link>
          <Link
            to="/secretaria/historico"
            className="min-h-[56px] rounded-xl border border-[#E3DDD1] bg-white px-4 py-3 flex items-center gap-2.5 text-base font-semibold text-[#1D2430] hover:bg-[#FAF8F3]"
          >
            <History className="h-5 w-5 text-[#1B3B6F]" aria-hidden="true" />
            <span>Histórico e recuperação</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
