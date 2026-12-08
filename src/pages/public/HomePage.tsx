import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CalendarCheck,
  ChevronRight,
  Church,
  Clock,
  DoorClosed,
  DoorOpen,
  Megaphone,
  Phone,
  Sun,
} from 'lucide-react';
import type { ComputedOccurrence, Priest, PublicOverview } from '../../domain/models';
import {
  formatRelativeDayLabel,
  formatTimeBr,
  toBahiaDateKey,
} from '../../domain/dateUtils';
import { formatPriestName } from '../../domain/rules';
import { mockApi, MockApiError } from '../../services/mockApi';
import { useCathedral } from '../../services/CathedralContext';

function resolvePriestsText(occ: ComputedOccurrence, priests: Priest[]): string | null {
  if (occ.priestPending) return 'Sacerdote a definir';
  if (!occ.priestIds.length) return null;
  const names = occ.priestIds
    .map((id) => priests.find((p) => p.id === id))
    .filter((p): p is Priest => Boolean(p))
    .map(formatPriestName);
  return names.length > 0 ? names.join(', ') : null;
}

export function HomePage() {
  const { revision } = useCathedral();
  const [data, setData] = useState<PublicOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setError(null);
    mockApi
      .getPublicOverview()
      .then((res) => {
        if (active) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof MockApiError
              ? err.message
              : 'Não foi possível carregar as informações da Catedral.'
          );
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [revision]);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl space-y-5 py-4" aria-busy="true">
        <div className="h-40 rounded-2xl bg-[#F3EFE6] animate-pulse" />
        <div className="h-56 rounded-2xl bg-[#F3EFE6] animate-pulse" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-24 rounded-2xl bg-[#F3EFE6] animate-pulse" />
          <div className="h-24 rounded-2xl bg-[#F3EFE6] animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-950 space-y-3">
        <h1 className="font-heading text-2xl font-bold">Não foi possível atualizar agora</h1>
        <p className="text-base">{error ?? 'Tente novamente em alguns instantes.'}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex min-h-[48px] items-center rounded-xl bg-[#1B3B6F] px-5 py-2.5 text-base font-semibold text-white hover:bg-[#132B52]"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const nowDate = new Date(data.nowIso);
  const todayKey = toBahiaDateKey(nowDate);
  const { openingStatus } = data;

  const isExceptional = openingStatus.status === 'fechada_excepcionalmente';
  const heroTitle = openingStatus.isOpen
    ? 'Aberta agora'
    : isExceptional
      ? 'Fechada excepcionalmente'
      : openingStatus.status === 'horario_nao_confirmado'
        ? 'Horário não confirmado'
        : 'Fechada agora';

  const heroTitleColor = openingStatus.isOpen
    ? 'text-emerald-700'
    : isExceptional
      ? 'text-amber-800'
      : 'text-[#3D4654]';

  const heroSubline = openingStatus.reason
    ? openingStatus.reason
    : openingStatus.nextChangeLabel ?? '';

  const heroSourceLine = openingStatus.isHumanConfirmed
    ? openingStatus.lastConfirmedAt
      ? `Confirmado pela secretaria em ${openingStatus.lastConfirmedAt}`
      : 'Confirmado pela secretaria'
    : 'Conforme horário habitual';

  const StatusIcon = openingStatus.isOpen
    ? DoorOpen
    : isExceptional
      ? AlertTriangle
      : DoorClosed;

  const confessionPriests = data.nextConfession
    ? resolvePriestsText(data.nextConfession, data.priests)
    : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Avisos urgentes (exibidos apenas quando ativos, de forma enxuta) */}
      {data.urgentAnnouncements.length > 0 && (
        <section aria-label="Avisos urgentes" className="space-y-2.5">
          {data.urgentAnnouncements.map((ann) => (
            <Link
              key={ann.id}
              to={`/avisos#aviso-${ann.id}`}
              className="block rounded-2xl border border-[#D4B475] bg-[#FBF5E8] px-4 py-3.5 hover:border-[#A67C2E] transition-colors"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 text-[#A67C2E] mt-0.5" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  {ann.title && (
                    <h2 className="font-heading text-lg font-bold text-[#171D26] leading-snug">
                      {ann.title}
                    </h2>
                  )}
                  <p className="text-sm text-[#3D4654] line-clamp-2 mt-0.5">{ann.content}</p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-[#A67C2E] mt-0.5" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </section>
      )}

      {/* Situação atual da Catedral — foco central, mínimo e imediato */}
      <section
        aria-label="Situação atual da Catedral"
        className={`rounded-2xl border bg-white px-6 py-7 text-center shadow-2xs space-y-1.5 ${
          isExceptional ? 'border-amber-400 bg-amber-50/40' : 'border-[#E3DDD1]'
        }`}
      >
        <div className="flex justify-center pb-1">
          <StatusIcon className={`h-8 w-8 ${heroTitleColor}`} aria-hidden="true" />
        </div>

        <h1 className={`font-heading text-3xl sm:text-4xl font-bold ${heroTitleColor}`}>
          {heroTitle}
        </h1>

        {heroSubline && (
          <p className="text-lg font-semibold text-[#171D26]">{heroSubline}</p>
        )}

        <p className="text-base text-[#3D4654]">{heroSourceLine}</p>
      </section>

      {/* Próximas 3 informações essenciais — lista limpa com divisórias */}
      <section
        aria-label="Próximas celebrações"
        className="divide-y divide-[#E8E2D6] rounded-2xl border border-[#E3DDD1] bg-white overflow-hidden"
      >
        {/* 1. Santa Missa */}
        <Link
          to="/calendario?filtro=missa"
          className="flex items-center gap-4 px-5 py-4.5 hover:bg-[#FAF8F3] transition-colors min-h-[82px]"
        >
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E9EFF7] text-[#1B3B6F]">
            <Church className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold text-[#171D26]">Santa Missa</p>
            <p className="text-base text-[#3D4654]">
              {data.nextMass
                ? `${formatRelativeDayLabel(data.nextMass.date, todayKey)}, às ${formatTimeBr(data.nextMass.startTime)}`
                : 'Toque para ver os horários'}
            </p>
            {data.nextMass?.location && (
              <p className="text-sm font-medium text-[#1B3B6F] mt-0.5">{data.nextMass.location}</p>
            )}
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-[#6B7280]" aria-hidden="true" />
        </Link>

        {/* 2. Confissões */}
        <Link
          to="/calendario?filtro=confissao"
          className="flex items-center gap-4 px-5 py-4.5 hover:bg-[#FAF8F3] transition-colors min-h-[82px]"
        >
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FBF5E8] text-[#A67C2E]">
            <CalendarCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-lg font-bold text-[#171D26]">Confissões</p>
              {data.nextConfession && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    data.nextConfession.effectiveStatus === 'confirmada'
                      ? 'bg-emerald-50 text-emerald-900 border border-emerald-300'
                      : 'bg-amber-50 text-amber-950 border border-amber-400'
                  }`}
                >
                  {data.nextConfession.effectiveStatus === 'confirmada'
                    ? 'Confirmada'
                    : 'Aguardando confirmação'}
                </span>
              )}
            </div>
            <p className="text-base text-[#3D4654]">
              {data.nextConfession
                ? `${formatRelativeDayLabel(data.nextConfession.date, todayKey)}, às ${formatTimeBr(data.nextConfession.startTime)}`
                : 'Toque para ver os horários'}
            </p>
            {data.nextConfession && (
              <p className="text-sm font-medium text-[#1B3B6F] mt-0.5">
                {data.nextConfession.location}
                {confessionPriests ? ` · ${confessionPriests}` : ''}
              </p>
            )}
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-[#6B7280]" aria-hidden="true" />
        </Link>

        {/* 3. Próxima atividade (Adoração ao Santíssimo) */}
        <Link
          to="/calendario?filtro=adoracao"
          className="flex items-center gap-4 px-5 py-4.5 hover:bg-[#FAF8F3] transition-colors min-h-[82px]"
        >
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F3EFE6] text-[#1B3B6F]">
            <Sun className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold text-[#171D26]">
              {data.nextActivity ? data.nextActivity.title : 'Adoração ao Santíssimo'}
            </p>
            <p className="text-base text-[#3D4654]">
              {data.nextActivity
                ? `${formatRelativeDayLabel(data.nextActivity.date, todayKey)}, às ${formatTimeBr(data.nextActivity.startTime)}`
                : 'Às quintas-feiras'}
            </p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-[#6B7280]" aria-hidden="true" />
        </Link>
      </section>

      {/* Grade 2x2 de atalhos limpos */}
      <section aria-label="Atalhos rápidos" className="grid grid-cols-2 gap-3">
        <Link
          to="/calendario"
          className="min-h-[96px] rounded-2xl border border-[#E3DDD1] bg-white p-4 flex flex-col items-center justify-center gap-2 text-center hover:border-[#1B3B6F] hover:bg-[#FAF8F3] transition-colors"
        >
          <Calendar className="h-7 w-7 text-[#1B3B6F]" aria-hidden="true" />
          <span className="text-lg font-bold text-[#171D26]">Calendário</span>
        </Link>

        <Link
          to="/avisos"
          className="min-h-[96px] rounded-2xl border border-[#E3DDD1] bg-white p-4 flex flex-col items-center justify-center gap-2 text-center hover:border-[#1B3B6F] hover:bg-[#FAF8F3] transition-colors"
        >
          <Megaphone className="h-7 w-7 text-[#1B3B6F]" aria-hidden="true" />
          <span className="text-lg font-bold text-[#171D26]">Avisos</span>
        </Link>

        <Link
          to="/contato#horarios"
          className="min-h-[96px] rounded-2xl border border-[#E3DDD1] bg-white p-4 flex flex-col items-center justify-center gap-2 text-center hover:border-[#1B3B6F] hover:bg-[#FAF8F3] transition-colors"
        >
          <Clock className="h-7 w-7 text-[#1B3B6F]" aria-hidden="true" />
          <span className="text-lg font-bold text-[#171D26]">Horários</span>
        </Link>

        <Link
          to="/contato"
          className="min-h-[96px] rounded-2xl border border-[#E3DDD1] bg-white p-4 flex flex-col items-center justify-center gap-2 text-center hover:border-[#1B3B6F] hover:bg-[#FAF8F3] transition-colors"
        >
          <Phone className="h-7 w-7 text-[#1B3B6F]" aria-hidden="true" />
          <span className="text-lg font-bold text-[#171D26]">Contato</span>
        </Link>
      </section>
    </div>
  );
}
