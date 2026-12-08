import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Church,
  Clock,
  Copy,
  HeartHandshake,
  MapPin,
  Megaphone,
  Phone,
  Share2,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { Announcement, ComputedOccurrence, Priest, PublicOverview } from '../../domain/models';
import {
  capitalize,
  formatDateTimeBr,
  formatFullDateBr,
  formatRelativeDayLabel,
  formatTimeBr,
  formatTimeRangeBr,
  toBahiaDateKey,
} from '../../domain/dateUtils';
import { CATEGORY_LABELS, formatPriestName } from '../../domain/rules';
import { mockApi, MockApiError } from '../../services/mockApi';
import { useCathedral } from '../../services/CathedralContext';
import { OccurrenceStatusBadge, OpeningStatusBadge } from '../../components/StatusBadges';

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
  const { revision, showToast } = useCathedral();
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

  const shareAnnouncementWhatsApp = (ann: Announcement) => {
    const url = `${window.location.origin}/avisos#aviso-${ann.id}`;
    const text = `Aviso da Catedral Nossa Senhora de Fátima:\n${ann.title ? `*${ann.title}*\n` : ''}${ann.content}\n\nMais informações: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const copyAnnouncementLink = async (ann: Announcement) => {
    const url = `${window.location.origin}/avisos#aviso-${ann.id}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Endereço do aviso copiado.', 'info');
    } catch {
      showToast('Copie o endereço na barra do navegador.', 'info');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 py-6" aria-busy="true">
        <div className="h-32 rounded-2xl bg-[#F3EFE6] animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-36 rounded-2xl bg-[#F3EFE6] animate-pulse" />
          <div className="h-36 rounded-2xl bg-[#F3EFE6] animate-pulse" />
          <div className="h-36 rounded-2xl bg-[#F3EFE6] animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-950 space-y-3">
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

  return (
    <div className="space-y-8">
      {/* 1. Avisos urgentes */}
      {data.urgentAnnouncements.length > 0 && (
        <section aria-label="Avisos urgentes" className="space-y-3">
          {data.urgentAnnouncements.map((ann) => (
            <article
              key={ann.id}
              className="rounded-2xl border-2 border-[#C5A059] bg-[#FBF5E8] p-5 shadow-xs"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="h-6 w-6 shrink-0 text-[#A67C2E] mt-0.5" aria-hidden="true" />
                <div className="flex-1 space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#8C6520]">
                    Aviso importante
                  </p>
                  {ann.title && (
                    <h2 className="font-heading text-2xl font-bold text-[#1D2430]">{ann.title}</h2>
                  )}
                  <p className="text-base leading-relaxed text-[#1D2430] whitespace-pre-line">
                    {ann.content}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => shareAnnouncementWhatsApp(ann)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D4B475] bg-white px-3 py-1.5 text-sm font-semibold text-[#1B3B6F] hover:bg-[#FAF8F3]"
                    >
                      <Share2 className="h-4 w-4" aria-hidden="true" />
                      <span>Compartilhar no WhatsApp</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyAnnouncementLink(ann)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E3DDD1] bg-white px-3 py-1.5 text-sm font-medium text-[#4B5565] hover:bg-[#FAF8F3]"
                    >
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>Copiar link</span>
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* 2. Situação atual da Catedral */}
      <section
        aria-labelledby="heading-situacao"
        className="rounded-2xl border border-[#E3DDD1] bg-white p-6 shadow-xs"
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-[#4B5565]">
              {capitalize(formatFullDateBr(todayKey))}
            </p>
            <span className="text-xs font-medium text-[#8C6520]">
              {openingStatus.isHumanConfirmed
                ? 'Informação confirmada pela secretaria'
                : 'Informação automática pelo horário habitual'}
            </span>
          </div>

          <h1 id="heading-situacao" className="font-heading text-3xl sm:text-4xl font-bold text-[#1B3B6F]">
            Situação atual da Catedral
          </h1>

          <div className="pt-1">
            <OpeningStatusBadge status={openingStatus.status} large />
          </div>

          <p className="text-base sm:text-lg text-[#1D2430] leading-relaxed">
            {openingStatus.description}
          </p>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#F0EAE0] text-sm">
            {openingStatus.nextChangeLabel && (
              <div className="flex items-start gap-2">
                <Clock className="h-4 w-4 text-[#A67C2E] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <dt className="text-[#4B5565]">Horário previsto</dt>
                  <dd className="font-semibold text-[#1D2430]">{openingStatus.nextChangeLabel}</dd>
                </div>
              </div>
            )}
            {openingStatus.lastConfirmedAt && (
              <div className="flex items-start gap-2">
                <UserCheck className="h-4 w-4 text-[#1B3B6F] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <dt className="text-[#4B5565]">Última confirmação</dt>
                  <dd className="font-semibold text-[#1D2430]">
                    {openingStatus.lastConfirmedAt}
                  </dd>
                </div>
              </div>
            )}
          </dl>
        </div>
      </section>

      {/* 3, 4, 5. Próxima Missa, Próxima Confissão, Próxima Atividade */}
      <section aria-label="Próximas celebrações e atividades" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 3. Próxima Santa Missa */}
        <article className="rounded-2xl border border-[#E3DDD1] bg-white p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[#1B3B6F]">
              <Church className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="font-heading text-xl font-bold">Próxima Santa Missa</h2>
            </div>
            {data.nextMass ? (
              <>
                <p className="text-base font-semibold text-[#1D2430]">
                  {formatRelativeDayLabel(data.nextMass.date, todayKey)} ·{' '}
                  {formatTimeBr(data.nextMass.startTime)}
                </p>
                <p className="text-sm text-[#4B5565]">{data.nextMass.title}</p>
                <OccurrenceStatusBadge occurrence={data.nextMass} />
                {resolvePriestsText(data.nextMass, data.priests) && (
                  <p className="text-sm text-[#4B5565]">
                    Celebrante: {resolvePriestsText(data.nextMass, data.priests)}
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-[#4B5565]">Nenhuma missa programada nos próximos dias.</p>
            )}
          </div>
          <Link
            to="/calendario?filtro=missa"
            className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-[#1B3B6F] hover:underline"
          >
            <span>Ver horários de missa</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </article>

        {/* 4. Próxima Confissão */}
        <article className="rounded-2xl border border-[#E3DDD1] bg-white p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[#1B3B6F]">
              <HeartHandshake className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="font-heading text-xl font-bold">Próxima Confissão</h2>
            </div>
            {data.nextConfession ? (
              <>
                <p className="text-base font-semibold text-[#1D2430]">
                  {formatRelativeDayLabel(data.nextConfession.date, todayKey)} ·{' '}
                  {formatTimeRangeBr(data.nextConfession.startTime, data.nextConfession.endTime)}
                </p>
                <OccurrenceStatusBadge occurrence={data.nextConfession} />
                {data.nextConfession.effectiveStatus === 'confirmada' ? (
                  <p className="text-sm text-[#1D2430]">
                    Sacerdote:{' '}
                    <strong>
                      {resolvePriestsText(data.nextConfession, data.priests) ?? 'A definir'}
                    </strong>
                  </p>
                ) : (
                  <p className="text-sm text-[#4B5565]">
                    Horário previsto, ainda sem confirmação da secretaria. Consulte novamente antes
                    de sair.
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-[#4B5565]">
                Nenhuma confissão programada nos próximos dias.
              </p>
            )}
          </div>
          <Link
            to="/calendario?filtro=confissao"
            className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-[#1B3B6F] hover:underline"
          >
            <span>Ver calendário de confissões</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </article>

        {/* 5. Próxima Atividade Religiosa */}
        <article className="rounded-2xl border border-[#E3DDD1] bg-white p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[#1B3B6F]">
              <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 className="font-heading text-xl font-bold">Próxima Atividade</h2>
            </div>
            {data.nextActivity ? (
              <>
                <p className="text-base font-semibold text-[#1D2430]">{data.nextActivity.title}</p>
                <p className="text-sm text-[#4B5565]">
                  {formatRelativeDayLabel(data.nextActivity.date, todayKey)} ·{' '}
                  {formatTimeRangeBr(data.nextActivity.startTime, data.nextActivity.endTime)}
                </p>
                <OccurrenceStatusBadge occurrence={data.nextActivity} />
                <p className="text-sm text-[#4B5565]">{data.nextActivity.location}</p>
              </>
            ) : (
              <p className="text-sm text-[#4B5565]">
                Nenhuma outra atividade programada nos próximos dias.
              </p>
            )}
          </div>
          <Link
            to="/calendario"
            className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-[#1B3B6F] hover:underline"
          >
            <span>Ver toda a programação</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </article>
      </section>

      {/* 6. Programação do dia */}
      <section aria-labelledby="heading-hoje" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="heading-hoje" className="font-heading text-2xl sm:text-3xl font-bold text-[#1B3B6F]">
            Programação de hoje
          </h2>
          <Link
            to="/calendario"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#1B3B6F] hover:underline"
          >
            <Calendar className="h-4 w-4" aria-hidden="true" />
            <span>Calendário completo</span>
          </Link>
        </div>

        {data.todayOccurrences.length === 0 ? (
          <div className="rounded-2xl border border-[#E3DDD1] bg-white p-5 text-base text-[#4B5565]">
            Não há atividades religiosas cadastradas para hoje.
          </div>
        ) : (
          <ul className="divide-y divide-[#ECE6DA] rounded-2xl border border-[#E3DDD1] bg-white overflow-hidden">
            {data.todayOccurrences.map((occ) => {
              const priestsText = resolvePriestsText(occ, data.priests);
              return (
                <li key={occ.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-[#1B3B6F]">
                        {formatTimeBr(occ.startTime)} – {formatTimeBr(occ.endTime)}
                      </span>
                      <span className="text-xs font-medium uppercase tracking-wide text-[#8C6520]">
                        {CATEGORY_LABELS[occ.category]}
                      </span>
                    </div>
                    <p
                      className={`text-lg font-semibold ${
                        occ.effectiveStatus === 'cancelada'
                          ? 'line-through text-[#4B5565]'
                          : 'text-[#1D2430]'
                      }`}
                    >
                      {occ.title}
                    </p>
                    <p className="text-sm text-[#4B5565]">
                      {occ.location}
                      {priestsText ? ` · ${priestsText}` : ''}
                    </p>
                    {occ.cancellationReason && (
                      <p className="text-sm text-rose-800">{occ.cancellationReason}</p>
                    )}
                  </div>
                  <div className="shrink-0">
                    <OccurrenceStatusBadge occurrence={occ} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 7. Acesso rápido ao calendário */}
      <section className="rounded-2xl border border-[#D4E0F0] bg-[#E9EFF7]/60 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-heading text-2xl font-bold text-[#1B3B6F]">
            Consulte os próximos dias no calendário
          </h2>
          <p className="text-base text-[#1D2430]">
            Veja missas, confissões, adorações e festividades por mês ou em lista.
          </p>
        </div>
        <Link
          to="/calendario"
          className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-xl bg-[#1B3B6F] px-5 py-3 text-base font-semibold text-white hover:bg-[#132B52]"
        >
          <Calendar className="h-5 w-5" aria-hidden="true" />
          <span>Abrir calendário</span>
        </Link>
      </section>

      {/* 8. Avisos recentes */}
      <section aria-labelledby="heading-avisos" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="heading-avisos" className="font-heading text-2xl sm:text-3xl font-bold text-[#1B3B6F]">
            Avisos recentes
          </h2>
          <Link
            to="/avisos"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#1B3B6F] hover:underline"
          >
            <Megaphone className="h-4 w-4" aria-hidden="true" />
            <span>Ver todos os avisos</span>
          </Link>
        </div>

        {data.recentAnnouncements.length === 0 ? (
          <div className="rounded-2xl border border-[#E3DDD1] bg-white p-5 text-base text-[#4B5565]">
            Nenhum aviso ativo no mural no momento.
          </div>
        ) : (
          <div className="space-y-3">
            {data.recentAnnouncements.map((ann) => (
              <article
                key={ann.id}
                className="rounded-2xl border border-[#E3DDD1] bg-white p-5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B5565]">
                  <span>Publicado em {formatDateTimeBr(ann.publishedAt)}</span>
                  {ann.important && (
                    <span className="rounded-full bg-[#FBF5E8] border border-[#C5A059] px-2.5 py-0.5 font-semibold text-[#8C6520]">
                      Importante
                    </span>
                  )}
                </div>
                {ann.title && (
                  <h3 className="font-heading text-xl font-bold text-[#1D2430]">{ann.title}</h3>
                )}
                <p className="text-base text-[#1D2430] leading-relaxed whitespace-pre-line">
                  {ann.content}
                </p>
                <div className="pt-1 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => shareAnnouncementWhatsApp(ann)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E3DDD1] px-3 py-1.5 text-sm font-medium text-[#1B3B6F] hover:bg-[#FAF8F3]"
                  >
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyAnnouncementLink(ann)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E3DDD1] px-3 py-1.5 text-sm font-medium text-[#4B5565] hover:bg-[#FAF8F3]"
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Copiar link</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 9. Informações de contato */}
      <section
        aria-labelledby="heading-contato"
        className="rounded-2xl border border-[#E3DDD1] bg-white p-6 space-y-3"
      >
        <h2 id="heading-contato" className="font-heading text-2xl font-bold text-[#1B3B6F]">
          Informações de contato
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-base text-[#1D2430]">
          <div className="flex items-start gap-2.5">
            <MapPin className="h-5 w-5 text-[#A67C2E] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Endereço</p>
              <p className="text-sm text-[#4B5565]">{data.settings.address}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Phone className="h-5 w-5 text-[#A67C2E] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Secretaria Paroquial</p>
              <p className="text-sm text-[#4B5565]">{data.settings.phone}</p>
              <p className="text-xs text-[#4B5565] mt-0.5">{data.settings.secretaryHoursNote}</p>
            </div>
          </div>
        </div>
        <div className="pt-1">
          <Link
            to="/contato"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#1B3B6F] hover:underline"
          >
            <span>Ver horários habituais e formas de contato</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
