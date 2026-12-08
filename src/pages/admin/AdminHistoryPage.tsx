import { useEffect, useState } from 'react';
import { Fingerprint, History, RotateCcw, ShieldAlert } from 'lucide-react';
import type { Announcement, AuditLog } from '../../domain/models';
import { formatDateTimeBr } from '../../domain/dateUtils';
import { mockApi, MockApiError } from '../../services/mockApi';
import { useCathedral } from '../../services/CathedralContext';

export function AdminHistoryPage() {
  const { session, isOnline, revision, showToast, reauthenticate } = useCathedral();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [needsReauthAction, setNeedsReauthAction] = useState<(() => Promise<void>) | null>(null);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([mockApi.getAuditLogs(), mockApi.getAllAnnouncementsAdmin()]).then(
      ([auditList, annRes]) => {
        if (!active) return;
        setLogs(auditList);
        setAnnouncements(annRes.announcements);
      }
    );
    return () => {
      active = false;
    };
  }, [revision]);

  const handleUndo = async (auditId: string) => {
    setWorking(true);
    try {
      await mockApi.undoAuditLog(auditId);
      showToast('Alteração desfeita com sucesso.', 'success');
    } catch (err) {
      showToast(err instanceof MockApiError ? err.message : 'Não foi possível desfazer.', 'error');
    } finally {
      setWorking(false);
    }
  };

  const handleRestoreVersion = async (announcementId: string, versionId: string) => {
    setWorking(true);
    try {
      await mockApi.restoreAnnouncementVersion(announcementId, versionId);
      showToast('Versão anterior do aviso restaurada com sucesso.', 'success');
      setNeedsReauthAction(null);
    } catch (err) {
      if (err instanceof MockApiError && err.code === 'REAUTH_REQUIRED') {
        setNeedsReauthAction(() => async () => {
          await reauthenticate();
          await mockApi.restoreAnnouncementVersion(announcementId, versionId);
          showToast('Identidade confirmada e versão restaurada.', 'success');
          setNeedsReauthAction(null);
        });
      } else {
        showToast(
          err instanceof MockApiError ? err.message : 'Não foi possível restaurar esta versão.',
          'error'
        );
      }
    } finally {
      setWorking(false);
    }
  };

  const isAdmin = session?.role === 'admin';

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1B3B6F]">
          Histórico e recuperação
        </h1>
        <p className="text-lg text-[#4B5565] mt-1">
          Consulte alterações realizadas, desfaça mudanças recentes ou restaure versões anteriores de
          avisos.
        </p>
      </div>

      {/* Reauthentication prompt if required for sensitive action */}
      {needsReauthAction && (
        <section
          role="alert"
          className="rounded-3xl border-2 border-[#1B3B6F] bg-[#E9EFF7] p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5 text-[#1B3B6F]">
            <Fingerprint className="h-7 w-7 shrink-0" aria-hidden="true" />
            <h2 className="font-heading text-2xl font-bold">
              Confirme sua identidade para continuar
            </h2>
          </div>
          <p className="text-base text-[#1D2430]">
            Por segurança, esta operação exige uma confirmação recente (simulação demonstrativa).
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void needsReauthAction()}
              className="min-h-[56px] rounded-2xl bg-[#1B3B6F] px-6 py-3 text-lg font-bold text-white"
            >
              Confirmar com segurança
            </button>
            <button
              type="button"
              onClick={() => setNeedsReauthAction(null)}
              className="min-h-[56px] rounded-2xl border border-[#C6D5EB] bg-white px-5 py-3 text-lg font-semibold text-[#1B3B6F]"
            >
              Cancelar
            </button>
          </div>
        </section>
      )}

      {/* Announcement Version Recovery */}
      <section className="space-y-4">
        <h2 className="font-heading text-2xl font-bold text-[#1B3B6F]">
          Versões anteriores de avisos
        </h2>

        {!isAdmin && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-base text-amber-950">
            <ShieldAlert className="h-6 w-6 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
            <p>
              A restauração de versões anteriores de avisos é exclusiva do perfil{' '}
              <strong>Administrador responsável</strong>.
            </p>
          </div>
        )}

        <div className="space-y-4">
          {announcements.map((ann) => (
            <article
              key={ann.id}
              className="rounded-2xl border border-[#E3DDD1] bg-white p-5 space-y-3"
            >
              <div>
                <p className="text-sm text-[#4B5565]">
                  Aviso atual {ann.archived ? '(removido do mural)' : ''}
                </p>
                <h3 className="font-heading text-xl font-bold text-[#1D2430]">
                  {ann.title || 'Aviso sem título'}
                </h3>
                <p className="text-base text-[#1D2430] mt-1">{ann.content}</p>
              </div>

              {ann.versions.length > 1 && (
                <div className="pt-3 border-t border-[#F0EAE0] space-y-2.5">
                  <p className="text-sm font-bold text-[#4B5565]">
                    Versões salvas ({ann.versions.length}):
                  </p>
                  <ul className="space-y-2">
                    {[...ann.versions]
                      .reverse()
                      .slice(1)
                      .map((ver) => (
                        <li
                          key={ver.versionId}
                          className="rounded-xl border border-[#E3DDD1] bg-[#FAF8F3] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <p className="text-xs text-[#4B5565]">
                              Salva em {formatDateTimeBr(ver.savedAt)} por {ver.savedByName}
                            </p>
                            {ver.title && (
                              <p className="text-base font-bold text-[#1D2430]">{ver.title}</p>
                            )}
                            <p className="text-base text-[#4B5565]">{ver.content}</p>
                          </div>
                          {isAdmin && (
                            <button
                              type="button"
                              disabled={working || !isOnline}
                              onClick={() => void handleRestoreVersion(ann.id, ver.versionId)}
                              className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-xl bg-[#1B3B6F] px-4 py-2 text-base font-bold text-white hover:bg-[#132B52] disabled:opacity-50"
                            >
                              <RotateCcw className="h-4 w-4" aria-hidden="true" />
                              <span>Restaurar versão</span>
                            </button>
                          )}
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* Audit Log */}
      <section className="space-y-3">
        <h2 className="font-heading text-2xl font-bold text-[#1B3B6F] flex items-center gap-2">
          <History className="h-6 w-6" aria-hidden="true" />
          <span>Registro de alterações recentes</span>
        </h2>

        {logs.length === 0 ? (
          <p className="text-base text-[#4B5565]">Nenhuma alteração registrada ainda.</p>
        ) : (
          <ul className="space-y-3">
            {logs.slice(0, 30).map((log) => (
              <li
                key={log.id}
                className="rounded-2xl border border-[#E3DDD1] bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-base font-bold text-[#1D2430]">{log.summary}</p>
                  <p className="text-sm text-[#4B5565]">
                    {formatDateTimeBr(log.timestamp)} · por {log.actorName}
                    {log.undone ? ' · (Desfeita)' : ''}
                  </p>
                </div>

                {!log.undone && log.entityType !== 'user' && log.entityType !== 'system' && (
                  <button
                    type="button"
                    disabled={working || !isOnline}
                    onClick={() => void handleUndo(log.id)}
                    className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-xl border border-[#E3DDD1] px-4 py-2 text-base font-semibold text-[#1B3B6F] hover:bg-[#FAF8F3] disabled:opacity-50"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Desfazer</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
