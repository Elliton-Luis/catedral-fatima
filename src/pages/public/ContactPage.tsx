import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { OpeningSchedule, Settings } from '../../domain/models';
import { capitalize, DAY_NAMES_FULL, formatTimeBr } from '../../domain/dateUtils';
import { mockApi } from '../../services/mockApi';
import { useCathedral } from '../../services/CathedralContext';

export function ContactPage() {
  const { revision } = useCathedral();
  const location = useLocation();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [schedules, setSchedules] = useState<OpeningSchedule[]>([]);

  useEffect(() => {
    let active = true;
    mockApi.getPublicOverview().then((res) => {
      if (active) {
        setSettings(res.settings);
        setSchedules(res.openingSchedules);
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

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.mapsQuery)}`;
  const whatsappUrl = `https://wa.me/${settings.whatsapp.replace(/\D/g, '')}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1B3B6F]">
          Contato e Horários Habituais
        </h1>
        <p className="text-base text-[#4B5565]">
          {settings.cathedralName} — {settings.cityState}
        </p>
      </div>

      <section className="rounded-2xl border border-[#E3DDD1] bg-white p-6 space-y-5">
        <div className="flex items-start gap-3">
          <MapPin className="h-6 w-6 text-[#A67C2E] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="font-heading text-xl font-bold text-[#1B3B6F]">Endereço</h2>
            <p className="text-base text-[#1D2430]">{settings.address}</p>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#1B3B6F] underline underline-offset-4"
            >
              <span>Abrir no mapa</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="border-t border-[#F0EAE0] pt-4 grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="flex items-start gap-3">
            <Phone className="h-5 w-5 text-[#A67C2E] shrink-0 mt-1" aria-hidden="true" />
            <div>
              <h2 className="font-heading text-xl font-bold text-[#1B3B6F]">Telefone</h2>
              <p className="text-base text-[#1D2430]">{settings.phone}</p>
              <p className="text-sm text-[#4B5565] mt-1">{settings.secretaryHoursNote}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Mail className="h-5 w-5 text-[#A67C2E] shrink-0 mt-1" aria-hidden="true" />
            <div>
              <h2 className="font-heading text-xl font-bold text-[#1B3B6F]">E-mail</h2>
              <p className="text-base text-[#1D2430] break-all">{settings.email}</p>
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

      {/* Horários habituais */}
      <section id="horarios" className="rounded-2xl border border-[#E3DDD1] bg-white p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#1B3B6F]">
          <Clock className="h-5 w-5" aria-hidden="true" />
          <h2 className="font-heading text-2xl font-bold">Horários habituais de funcionamento</h2>
        </div>
        <p className="text-sm text-[#4B5565]">
          Horários de referência. Em datas especiais ou feriados, consulte a página inicial para
          confirmar eventuais alterações.
        </p>

        <ul className="divide-y divide-[#ECE6DA]">
          {schedules.map((s) => (
            <li
              key={s.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-base"
            >
              <span className="font-semibold text-[#1D2430]">
                {capitalize(DAY_NAMES_FULL[s.dayOfWeek])}
              </span>
              <span className="text-[#4B5565]">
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

      <div className="rounded-xl border border-[#E3DDD1] bg-[#F3EFE6] p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-[#4B5565]">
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
