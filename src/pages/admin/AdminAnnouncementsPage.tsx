import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Edit3, Megaphone, Trash2 } from 'lucide-react';
import type { Announcement } from '../../domain/models';
import {
  addDaysToDateKey,
  formatDateTimeBr,
  fromBahiaDateTime,
  toBahiaDateKey,
  toBahiaIso,
} from '../../domain/dateUtils';
import { isAnnouncementExpired } from '../../domain/rules';
import { mockApi, MockApiError } from '../../services/mockApi';
import { useCathedral } from '../../services/CathedralContext';

type ExpiryPreset = '3_dias' | '7_dias' | 'sem_prazo' | 'data';

export function AdminAnnouncementsPage() {
  const { isOnline, revision, showToast } = useCathedral();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [nowIso, setNowIso] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [important, setImportant] = useState(false);
  const [expiryPreset, setExpiryPreset] = useState<ExpiryPreset>('7_dias');
  const [customExpiryDate, setCustomExpiryDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    mockApi.getAllAnnouncementsAdmin().then((res) => {
      if (!active) return;
      setAnnouncements(res.announcements.filter((a) => !a.archived));
      setNowIso(res.nowIso);
      const todayKey = toBahiaDateKey(new Date(res.nowIso));
      setCustomExpiryDate((prev) => prev || addDaysToDateKey(todayKey, 5));
    });
    return () => {
      active = false;
    };
  }, [revision]);

  const computeExpiresAt = (): string | undefined => {
    const now = nowIso ? new Date(nowIso) : new Date();
    const todayKey = toBahiaDateKey(now);
    if (expiryPreset === '3_dias') {
      return toBahiaIso(fromBahiaDateTime(addDaysToDateKey(todayKey, 3), '23:59'));
    }
    if (expiryPreset === '7_dias') {
      return toBahiaIso(fromBahiaDateTime(addDaysToDateKey(todayKey, 7), '23:59'));
    }
    if (expiryPreset === 'data' && customExpiryDate) {
      return toBahiaIso(fromBahiaDateTime(customExpiryDate, '23:59'));
    }
    return undefined;
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setImportant(false);
    setExpiryPreset('7_dias');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      showToast('Escreva o que deseja avisar antes de publicar.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim() || undefined,
        content: content.trim(),
        important,
        expiresAt: computeExpiresAt(),
      };
      if (editingId) {
        const { auditId } = await mockApi.updateAnnouncement(editingId, payload);
        showToast('Aviso atualizado com sucesso.', 'success', auditId);
      } else {
        const { auditId } = await mockApi.publishAnnouncement(payload);
        showToast('Informação publicada com sucesso.', 'success', auditId);
      }
      resetForm();
    } catch (err) {
      showToast(
        err instanceof MockApiError ? err.message : 'Não foi possível publicar o aviso.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (ann: Announcement) => {
    setEditingId(ann.id);
    setTitle(ann.title ?? '');
    setContent(ann.content);
    setImportant(ann.important);
    if (ann.expiresAt) {
      setExpiryPreset('data');
      setCustomExpiryDate(toBahiaDateKey(new Date(ann.expiresAt)));
    } else {
      setExpiryPreset('sem_prazo');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleArchive = async (id: string) => {
    try {
      const { auditId } = await mockApi.archiveAnnouncement(id);
      showToast('Aviso removido do mural.', 'success', auditId);
      setConfirmRemoveId(null);
    } catch (err) {
      showToast(
        err instanceof MockApiError ? err.message : 'Não foi possível remover o aviso.',
        'error'
      );
    }
  };

  const nowDate = nowIso ? new Date(nowIso) : new Date();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1B3B6F]">
          {editingId ? 'Alterar aviso' : 'Publicar aviso'}
        </h1>
        <p className="text-lg text-[#4B5565] mt-1">
          Escreva em poucas palavras. O aviso aparece imediatamente na página dos fiéis.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-3xl border border-[#E3DDD1] bg-white p-6 space-y-6"
      >
        <label className="block space-y-2">
          <span className="text-xl font-bold text-[#1D2430]">O que deseja avisar?</span>
          <textarea
            rows={4}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Escreva aqui a mensagem para a comunidade..."
            className="w-full rounded-2xl border-2 border-[#C9C0B1] p-4 text-lg leading-relaxed focus:border-[#1B3B6F]"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-base font-semibold text-[#4B5565]">
            Título curto (opcional)
          </span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Mudança no horário da missa"
            className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-4 text-lg"
          />
        </label>

        <fieldset className="space-y-2.5">
          <legend className="text-lg font-bold text-[#1D2430]">
            Até quando este aviso deve aparecer?
          </legend>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(
              [
                { id: '3_dias', label: 'Por 3 dias' },
                { id: '7_dias', label: 'Por 7 dias' },
                { id: 'sem_prazo', label: 'Sem prazo' },
                { id: 'data', label: 'Escolher dia' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={expiryPreset === opt.id}
                onClick={() => setExpiryPreset(opt.id)}
                className={`min-h-[52px] rounded-xl border-2 px-3 py-2 text-base font-bold ${
                  expiryPreset === opt.id
                    ? 'border-[#1B3B6F] bg-[#1B3B6F] text-white'
                    : 'border-[#E3DDD1] bg-[#FAF8F3] text-[#1D2430]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {expiryPreset === 'data' && (
            <input
              type="date"
              aria-label="Data final do aviso"
              value={customExpiryDate}
              onChange={(e) => setCustomExpiryDate(e.target.value)}
              className="mt-2 min-h-[52px] rounded-xl border border-[#C9C0B1] px-4 text-lg"
            />
          )}
        </fieldset>

        {/* Important toggle */}
        <div className="space-y-2">
          <p className="text-lg font-bold text-[#1D2430]">É um aviso importante?</p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              aria-pressed={important}
              onClick={() => setImportant(true)}
              className={`min-h-[56px] rounded-xl border-2 px-4 py-3 text-lg font-bold ${
                important
                  ? 'border-[#A67C2E] bg-[#FBF5E8] text-[#6E4F16]'
                  : 'border-[#E3DDD1] bg-white text-[#4B5565]'
              }`}
            >
              Sim, destacar no topo
            </button>
            <button
              type="button"
              aria-pressed={!important}
              onClick={() => setImportant(false)}
              className={`min-h-[56px] rounded-xl border-2 px-4 py-3 text-lg font-bold ${
                !important
                  ? 'border-[#1B3B6F] bg-[#E9EFF7] text-[#1B3B6F]'
                  : 'border-[#E3DDD1] bg-white text-[#4B5565]'
              }`}
            >
              Não, aviso normal
            </button>
          </div>
        </div>

        {/* Live Preview */}
        {content.trim() && (
          <div className="space-y-2 pt-2 border-t border-[#ECE6DA]">
            <p className="text-sm font-bold uppercase tracking-wide text-[#4B5565]">
              Como os fiéis vão ver este aviso:
            </p>
            <div
              className={`rounded-2xl border-2 p-5 space-y-1.5 ${
                important
                  ? 'border-[#C5A059] bg-[#FBF5E8]'
                  : 'border-[#E3DDD1] bg-[#FAF8F3]'
              }`}
            >
              {important && (
                <p className="text-xs font-bold uppercase tracking-wider text-[#8C6520] flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Aviso importante — aparece no topo da página inicial</span>
                </p>
              )}
              {title.trim() && (
                <p className="font-heading text-2xl font-bold text-[#1D2430]">{title.trim()}</p>
              )}
              <p className="text-base text-[#1D2430] whitespace-pre-line">{content.trim()}</p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={saving || !isOnline}
            className="flex-1 min-h-[64px] rounded-2xl bg-[#1B3B6F] px-6 py-4 text-xl font-bold text-white hover:bg-[#132B52] disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            <span>
              {saving
                ? 'Publicando...'
                : editingId
                  ? 'Salvar alteração do aviso'
                  : 'Publicar aviso'}
            </span>
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[64px] rounded-2xl border border-[#E3DDD1] px-6 py-4 text-lg font-semibold text-[#4B5565]"
            >
              Cancelar edição
            </button>
          )}
        </div>
      </form>

      {/* Published Announcements List */}
      <section className="space-y-3">
        <h2 className="font-heading text-2xl font-bold text-[#1B3B6F] flex items-center gap-2">
          <Megaphone className="h-6 w-6" aria-hidden="true" />
          <span>Avisos publicados</span>
        </h2>

        {announcements.length === 0 ? (
          <p className="text-base text-[#4B5565]">Nenhum aviso publicado.</p>
        ) : (
          <div className="space-y-3">
            {announcements.map((ann) => {
              const expired = isAnnouncementExpired(ann, nowDate);
              return (
                <article
                  key={ann.id}
                  className="rounded-2xl border border-[#E3DDD1] bg-white p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#4B5565]">
                    <span>Publicado em {formatDateTimeBr(ann.publishedAt)}</span>
                    <div className="flex items-center gap-2">
                      {ann.important && (
                        <span className="rounded-full bg-[#FBF5E8] border border-[#C5A059] px-2.5 py-0.5 text-xs font-bold text-[#8C6520]">
                          Importante
                        </span>
                      )}
                      {expired && (
                        <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-xs font-bold text-stone-700">
                          Prazo encerrado
                        </span>
                      )}
                    </div>
                  </div>
                  {ann.title && (
                    <h3 className="font-heading text-xl font-bold text-[#1D2430]">{ann.title}</h3>
                  )}
                  <p className="text-base text-[#1D2430] whitespace-pre-line">{ann.content}</p>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[#F0EAE0]">
                    <button
                      type="button"
                      disabled={!isOnline}
                      onClick={() => startEdit(ann)}
                      className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#E3DDD1] px-4 py-2 text-base font-semibold text-[#1B3B6F] hover:bg-[#FAF8F3] disabled:opacity-50"
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                      <span>Alterar</span>
                    </button>

                    {confirmRemoveId === ann.id ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!isOnline}
                          onClick={() => void handleArchive(ann.id)}
                          className="min-h-[48px] rounded-xl bg-rose-700 px-4 py-2 text-base font-bold text-white hover:bg-rose-800"
                        >
                          Confirmar remoção
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(null)}
                          className="min-h-[48px] rounded-xl border border-[#E3DDD1] px-4 py-2 text-base font-semibold text-[#4B5565]"
                        >
                          Voltar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!isOnline}
                        onClick={() => setConfirmRemoveId(ann.id)}
                        className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-rose-200 px-4 py-2 text-base font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        <span>Remover</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
