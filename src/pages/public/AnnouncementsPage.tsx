import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertCircle, Copy, Megaphone, Share2 } from 'lucide-react';
import type { Announcement, AnnouncementCategory } from '../../domain/models';
import { formatDateTimeBr } from '../../domain/dateUtils';
import { mockApi } from '../../services/mockApi';
import { useCathedral } from '../../services/CathedralContext';

const CATEGORY_NAMES: Record<AnnouncementCategory, string> = {
  urgente: 'Urgente',
  celebracoes: 'Celebrações',
  pastoral: 'Pastoral',
  comunidade: 'Comunidade',
  funcionamento: 'Funcionamento',
};

export function AnnouncementsPage() {
  const { revision, showToast } = useCathedral();
  const location = useLocation();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    mockApi
      .getPublicAnnouncements()
      .then((res) => {
        if (active) {
          setAnnouncements(res.active);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [revision]);

  useEffect(() => {
    if (!loading && location.hash) {
      const el = document.getElementById(location.hash.slice(1));
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [loading, location.hash]);

  const shareWhatsApp = (ann: Announcement) => {
    const url = `${window.location.origin}/avisos#aviso-${ann.id}`;
    const text = `Aviso da Catedral Nossa Senhora de Fátima:\n${ann.title ? `*${ann.title}*\n` : ''}${ann.content}\n\nVeja em: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const copyLink = async (ann: Announcement) => {
    const url = `${window.location.origin}/avisos#aviso-${ann.id}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Endereço do aviso copiado.', 'info');
    } catch {
      showToast('Copie o endereço na barra do navegador.', 'info');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1B3B6F]">
          Mural de Avisos
        </h1>
        <p className="text-base text-[#4B5565]">
          Comunicados oficiais, orientações e notícias da Catedral.
        </p>
      </div>

      {loading ? (
        <div className="space-y-3">
          <div className="h-32 rounded-2xl bg-[#F3EFE6] animate-pulse" />
          <div className="h-32 rounded-2xl bg-[#F3EFE6] animate-pulse" />
        </div>
      ) : announcements.length === 0 ? (
        <div className="rounded-2xl border border-[#E3DDD1] bg-white p-8 text-center space-y-2">
          <Megaphone className="h-8 w-8 mx-auto text-[#A67C2E]" aria-hidden="true" />
          <p className="font-heading text-2xl font-bold text-[#1B3B6F]">Nenhum aviso no momento</p>
          <p className="text-base text-[#4B5565]">
            Quando a secretaria publicar novos comunicados, eles aparecerão aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((ann) => {
            const isHighlighted = location.hash === `#aviso-${ann.id}`;
            return (
              <article
                key={ann.id}
                id={`aviso-${ann.id}`}
                className={`rounded-2xl border p-5 sm:p-6 space-y-3 transition-shadow ${
                  ann.important
                    ? 'border-[#C5A059] bg-[#FBF5E8]'
                    : 'border-[#E3DDD1] bg-white'
                } ${isHighlighted ? 'ring-2 ring-[#1B3B6F]' : ''}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {ann.important && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#A67C2E] px-2.5 py-0.5 text-xs font-bold text-white">
                        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Importante</span>
                      </span>
                    )}
                    <span className="rounded-full border border-[#E3DDD1] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#1B3B6F]">
                      {CATEGORY_NAMES[ann.category]}
                    </span>
                  </div>
                  <span className="text-xs text-[#4B5565]">
                    Publicado em {formatDateTimeBr(ann.publishedAt)}
                  </span>
                </div>

                {ann.title && (
                  <h2 className="font-heading text-2xl font-bold text-[#1D2430]">{ann.title}</h2>
                )}

                <p className="text-lg leading-relaxed text-[#171D26] whitespace-pre-line">
                  {ann.content}
                </p>

                {ann.expiresAt && (
                  <p className="text-xs text-[#4B5565]">
                    Válido até {formatDateTimeBr(ann.expiresAt)}
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-[#E3DDD1]/70">
                  <button
                    type="button"
                    onClick={() => shareWhatsApp(ann)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D4B475] bg-white px-3.5 py-2 text-sm font-semibold text-[#1B3B6F] hover:bg-[#FAF8F3]"
                  >
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    <span>Compartilhar no WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyLink(ann)}
                    className="inline-flex min-h-[48px] items-center gap-1.5 rounded-lg border border-[#E3DDD1] bg-white px-3.5 py-2 text-base font-medium text-[#3D4654] hover:bg-[#FAF8F3]"
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Copiar link do aviso</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
