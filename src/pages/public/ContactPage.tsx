import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CalendarDays, Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone, WifiOff } from 'lucide-react';
import type { ChurchLocation, OpeningSchedule, Settings } from '../../domain/models';
import type { UsualScheduleGroup } from '../../domain/usualSchedule';
import { capitalize, DAY_NAMES_FULL, formatTimeBr } from '../../domain/dateUtils';
import { mockApi } from '../../services/mockApi';
import { useCathedral } from '../../services/CathedralContext';

export function ContactPage() {
  const { revision, isOnline } = useCathedral();
  const location = useLocation();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [schedules, setSchedules] = useState<OpeningSchedule[]>([]);
  const [usualSchedule, setUsualSchedule] = useState<UsualScheduleGroup[]>([]);

  useEffect(() => {
    let active = true;
    mockApi.getPublicOverview().then((res) => {
      if (active) {
        setSettings(res.settings);
        setSchedules(res.openingSchedules);
        setUsualSchedule(res.usualSchedule);
      }
    });
    return () => {
      active = false;
    };
  }, [revision]);

  useEffect(() => {
    if (settings && location.hash === '#horarios') {
      const el = document.getElementById('horarios');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [settings, location.hash]);

  if (!settings) {
    return <div className="h-64 rounded-2xl bg-[#F3EFE6] animate-pulse" />;
  }

  const whatsappUrl = `https://wa.me/${settings.whatsapp.replace(/\D/g, '')}`;
  const locations: ChurchLocation[] =
    settings.locations && settings.locations.length > 0
      ? settings.locations
      : [
          {
            id: 'loc_default',
            name: settings.cathedralName,
            address: settings.address,
            mapsQuery: settings.mapsQuery,
          },
        ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1B3B6F]">
          Contato e Horários Habituais
        </h1>
        <p className="text-base text-[#3D4654]">
          {settings.cathedralName} — {settings.cityState}
        </p>
      </div>

      {/* Endereços (suporta 1 ou múltiplos locais dinamicamente) */}
      <section className="rounded-2xl border border-[#E3DDD1] bg-white p-6 space-y-5">
        <div
          className={`grid grid-cols-1 ${locations.length > 1 ? 'sm:grid-cols-2' : ''} gap-5`}
        >
          {locations.map((loc, idx) => {
            const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              loc.mapsQuery || loc.address
            )}`;
            return (
              <div key={loc.id} className="flex items-start gap-3">
                <MapPin
                  className={`h-6 w-6 shrink-0 mt-0.5 ${
                    idx === 0 ? 'text-[#1B3B6F]' : 'text-[#A67C2E]'
                  }`}
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h2 className="font-heading text-xl font-bold text-[#1B3B6F]">{loc.name}</h2>
                  <p className="text-base text-[#171D26]">{loc.address}</p>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#1B3B6F] underline underline-offset-4"
                  >
                    <span>Abrir no mapa</span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-[#F0EAE0] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="flex items-start gap-3">
            <Phone className="h-5 w-5 text-[#A67C2E] shrink-0 mt-1" aria-hidden="true" />
            <div>
              <h2 className="font-heading text-xl font-bold text-[#1B3B6F]">Telefone</h2>
              <p className="text-lg font-semibold text-[#171D26]">{settings.phone}</p>
              {settings.phoneNote && (
                <p className="text-sm text-[#3D4654] mt-0.5">{settings.phoneNote}</p>
              )}
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Mail className="h-5 w-5 text-[#A67C2E] shrink-0 mt-1" aria-hidden="true" />
            <div>
              <h2 className="font-heading text-xl font-bold text-[#1B3B6F]">E-mail</h2>
              <p className="text-base text-[#171D26] break-all">{settings.email}</p>
            </div>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap gap-3">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[52px] items-center gap-2 rounded-xl bg-[#1B3B6F] px-5 py-3 text-lg font-bold text-white hover:bg-[#132B52]"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            <span>Mandar mensagem no WhatsApp</span>
          </a>
          <a
            href={`tel:${settings.phone.replace(/\D/g, '')}`}
            className="inline-flex min-h-[52px] items-center gap-2 rounded-xl border-2 border-[#1B3B6F] bg-white px-5 py-3 text-lg font-bold text-[#1B3B6F] hover:bg-[#E9EFF7]"
          >
            <Phone className="h-5 w-5" aria-hidden="true" />
            <span>Ligar para a secretaria</span>
          </a>
        </div>
      </section>

      {/* Locais das celebrações e Horário da Secretaria */}
      <section id="horarios" className="space-y-4 scroll-mt-24">
        {usualSchedule.length > 0 && (
          <div className="rounded-2xl border-2 border-[#1B3B6F] bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#1B3B6F]">
              <CalendarDays className="h-6 w-6" aria-hidden="true" />
              <h2 className="font-heading text-2xl font-bold">Missas e celebrações de sempre</h2>
            </div>

            {isOnline ? (
              <p className="text-base text-[#3D4654]">
                Programação de toda semana. Em datas especiais, veja o{' '}
                <Link to="/calendario" className="font-semibold text-[#1B3B6F] underline underline-offset-4">
                  calendário
                </Link>
                .
              </p>
            ) : (
              <p className="rounded-xl bg-amber-50 border border-amber-300 p-3 text-base text-amber-950 flex items-start gap-2">
                <WifiOff className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Você está sem internet. Estes são os horários de sempre; mudanças de última hora só
                  aparecem quando a internet voltar.
                </span>
              </p>
            )}

            <ul className="divide-y divide-[#ECE6DA]">
              {usualSchedule.map((group) => (
                <li key={group.days.join('-')} className="py-4 space-y-2">
                  <h3 className="text-xl font-bold text-[#171D26]">{group.daysLabel}</h3>
                  <ul className="space-y-1.5">
                    {group.lines.map((line) => (
                      <li key={`${line.category}-${line.label}-${line.location}`} className="text-lg text-[#171D26]">
                        <strong>{line.label}</strong> às {line.timesLabel}
                        <span className="block text-base text-[#3D4654]">
                          {line.location}
                          {line.needsConfirmation && ' · confirmada pela secretaria na véspera'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        )}

        {locations.some((l) => l.summary) && (
          <div className="rounded-2xl border border-[#E3DDD1] bg-white p-6 space-y-4">
            <h2 className="font-heading text-2xl font-bold text-[#1B3B6F]">
              Onde acontecem as celebrações
            </h2>
            <div
              className={`grid grid-cols-1 ${locations.length > 1 ? 'sm:grid-cols-2' : ''} gap-4`}
            >
              {locations.map((loc, idx) => (
                <div
                  key={loc.id}
                  className={`rounded-xl border p-4 space-y-1.5 ${
                    idx === 0
                      ? 'border-[#D4E0F0] bg-[#E9EFF7]/50'
                      : 'border-[#E3DDD1] bg-[#FBF5E8]'
                  }`}
                >
                  <p
                    className={`text-lg font-bold ${
                      idx === 0 ? 'text-[#1B3B6F]' : 'text-[#6E4F16]'
                    }`}
                  >
                    {loc.name}
                  </p>
                  {loc.summary && <p className="text-base text-[#171D26]">{loc.summary}</p>}
                  <p className="text-sm text-[#3D4654] pt-1">{loc.address}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Horário da Secretaria Paroquial */}
        <div className="rounded-2xl border border-[#E3DDD1] bg-white p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#1B3B6F]">
            <Clock className="h-5 w-5" aria-hidden="true" />
            <h2 className="font-heading text-2xl font-bold">
              Funcionamento da Secretaria Paroquial
            </h2>
          </div>
          <p className="text-base text-[#171D26] leading-relaxed">{settings.secretaryHoursNote}</p>
          {settings.secretaryScheduleLines && settings.secretaryScheduleLines.length > 0 && (
            <ul className="divide-y divide-[#ECE6DA] pt-1 text-base">
              {settings.secretaryScheduleLines.map((line) => (
                <li
                  key={line.label}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                >
                  <span className="font-semibold text-[#171D26]">{line.label}</span>
                  <span className="text-[#3D4654]">{line.hours}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Horários habituais de abertura */}
      <section className="rounded-2xl border border-[#E3DDD1] bg-white p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#1B3B6F]">
          <Clock className="h-5 w-5" aria-hidden="true" />
          <h2 className="font-heading text-2xl font-bold">Horários habituais de funcionamento</h2>
        </div>
        <p className="text-sm text-[#3D4654]">
          Horários de referência. Em datas especiais ou feriados, consulte a página inicial para
          confirmar eventuais alterações.
        </p>

        <ul className="divide-y divide-[#ECE6DA]">
          {schedules.map((s) => (
            <li
              key={s.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-base"
            >
              <span className="font-semibold text-[#171D26]">
                {capitalize(DAY_NAMES_FULL[s.dayOfWeek])}
              </span>
              <span className="text-[#3D4654]">
                {s.closedAllDay || s.intervals.length === 0
                  ? 'Fechada'
                  : s.intervals
                      .map((iv) => `${formatTimeBr(iv.start)} às ${formatTimeBr(iv.end)}`)
                      .join(' · ')}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="rounded-xl border border-[#E3DDD1] bg-[#F3EFE6] p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-[#3D4654]">
        <span>{settings.demoNoticeText}</span>
        <Link
          to="/secretaria"
          className="font-semibold text-[#1B3B6F] underline underline-offset-4"
        >
          Acesso da Secretaria
        </Link>
      </div>
    </div>
  );
}
