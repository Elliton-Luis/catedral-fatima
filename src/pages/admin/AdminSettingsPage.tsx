import { useEffect, useRef, useState } from 'react';
import { Download, Fingerprint, Save, ShieldAlert, ShieldCheck, Upload, Users } from 'lucide-react';
import type { Settings, User } from '../../domain/models';
import { formatDateTimeBr } from '../../domain/dateUtils';
import { mockApi, MockApiError } from '../../services/mockApi';
import { useCathedral } from '../../services/CathedralContext';

export function AdminSettingsPage() {
  const { session, isOnline, revision, showToast, reauthenticate } = useCathedral();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [saving, setSaving] = useState(false);
  const [pendingReauth, setPendingReauth] = useState<(() => Promise<void>) | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isAdmin = session?.role === 'admin';

  useEffect(() => {
    let active = true;
    mockApi.getSettings().then((s) => {
      if (active) setSettings(s);
    });
    if (isAdmin) {
      mockApi
        .getUsers()
        .then((u) => {
          if (active) setUsers(u);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [revision, isAdmin]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      await mockApi.updateSettings(settings);
      showToast('Configurações salvas com sucesso.', 'success');
    } catch (err) {
      if (err instanceof MockApiError && err.code === 'REAUTH_REQUIRED') {
        setPendingReauth(() => async () => {
          await reauthenticate();
          await mockApi.updateSettings(settings);
          showToast('Identidade confirmada e configurações salvas.', 'success');
          setPendingReauth(null);
        });
      } else {
        showToast(err instanceof MockApiError ? err.message : 'Erro ao salvar.', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleUser = async (userId: string) => {
    try {
      await mockApi.toggleUserActive(userId);
      showToast('Permissão de acesso atualizada.', 'success');
    } catch (err) {
      if (err instanceof MockApiError && err.code === 'REAUTH_REQUIRED') {
        setPendingReauth(() => async () => {
          await reauthenticate();
          await mockApi.toggleUserActive(userId);
          showToast('Identidade confirmada e acesso atualizado.', 'success');
          setPendingReauth(null);
        });
      } else {
        showToast(err instanceof MockApiError ? err.message : 'Erro ao atualizar acesso.', 'error');
      }
    }
  };

  const handleExportJson = async () => {
    try {
      const json = await mockApi.exportChurchJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${settings?.churchId ?? 'igreja'}-config.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Arquivo JSON exportado com sucesso.', 'success');
    } catch {
      showToast('Não foi possível exportar o JSON.', 'error');
    }
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await mockApi.importChurchJson(text);
      showToast('Configuração JSON importada com sucesso.', 'success');
    } catch (err) {
      if (err instanceof MockApiError && err.code === 'REAUTH_REQUIRED') {
        const text = await file.text();
        setPendingReauth(() => async () => {
          await reauthenticate();
          await mockApi.importChurchJson(text);
          showToast('Identidade confirmada e JSON importado.', 'success');
          setPendingReauth(null);
        });
      } else {
        showToast(err instanceof MockApiError ? err.message : 'Erro ao importar JSON.', 'error');
      }
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  if (!settings) {
    return <div className="h-64 rounded-2xl bg-[#F3EFE6] animate-pulse" />;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1B3B6F]">
          Configurações
        </h1>
        <p className="text-lg text-[#4B5565] mt-1">
          Informações institucionais da Catedral e acessos da secretaria.
        </p>
      </div>

      {!isAdmin && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 flex items-start gap-3 text-base text-amber-950">
          <ShieldAlert className="h-6 w-6 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
          <p>
            Você entrou com o perfil <strong>Secretaria</strong>. Para alterar configurações
            institucionais ou revogar acessos, entre como{' '}
            <strong>Administrador responsável</strong>.
          </p>
        </div>
      )}

      {pendingReauth && (
        <section
          role="alert"
          className="rounded-3xl border-2 border-[#1B3B6F] bg-[#E9EFF7] p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5 text-[#1B3B6F]">
            <Fingerprint className="h-7 w-7 shrink-0" aria-hidden="true" />
            <h2 className="font-heading text-2xl font-bold">Confirme sua identidade</h2>
          </div>
          <p className="text-base text-[#1D2430]">
            Por segurança, confirme sua identidade antes de salvar alterações administrativas.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => void pendingReauth()}
              className="min-h-[56px] rounded-2xl bg-[#1B3B6F] px-6 py-3 text-lg font-bold text-white"
            >
              Confirmar com segurança
            </button>
            <button
              type="button"
              onClick={() => setPendingReauth(null)}
              className="min-h-[56px] rounded-2xl border border-[#C6D5EB] bg-white px-5 py-3 text-lg font-semibold text-[#1B3B6F]"
            >
              Cancelar
            </button>
          </div>
        </section>
      )}

      {/* Cathedral Info Form */}
      <form
        onSubmit={(e) => void handleSaveSettings(e)}
        className="rounded-3xl border border-[#E3DDD1] bg-white p-6 space-y-4"
      >
        <h2 className="font-heading text-2xl font-bold text-[#1B3B6F]">Dados da Igreja</h2>

        <label className="block space-y-1">
          <span className="text-base font-bold">Nome da Igreja / Paróquia</span>
          <input
            type="text"
            disabled={!isAdmin}
            value={settings.cathedralName}
            onChange={(e) => setSettings({ ...settings, cathedralName: e.target.value })}
            className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-4 text-lg disabled:bg-[#F3EFE6]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-base font-bold">Endereço — Catedral (somente o Salão Paroquial)</span>
          <input
            type="text"
            disabled={!isAdmin}
            value={settings.address}
            onChange={(e) => setSettings({ ...settings, address: e.target.value })}
            className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-4 text-lg disabled:bg-[#F3EFE6]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-base font-bold">Endereço — Centro Cultural Lindinalva Cabral</span>
          <input
            type="text"
            disabled={!isAdmin}
            value={settings.culturalCenterAddress ?? ''}
            onChange={(e) => setSettings({ ...settings, culturalCenterAddress: e.target.value })}
            className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-4 text-lg disabled:bg-[#F3EFE6]"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-base font-bold">Telefone</span>
            <input
              type="text"
              disabled={!isAdmin}
              value={settings.phone}
              onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
              className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-4 text-lg disabled:bg-[#F3EFE6]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-base font-bold">E-mail</span>
            <input
              type="email"
              disabled={!isAdmin}
              value={settings.email}
              onChange={(e) => setSettings({ ...settings, email: e.target.value })}
              className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-4 text-lg disabled:bg-[#F3EFE6]"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-base font-bold">Horário de atendimento da secretaria</span>
          <input
            type="text"
            disabled={!isAdmin}
            value={settings.secretaryHoursNote}
            onChange={(e) => setSettings({ ...settings, secretaryHoursNote: e.target.value })}
            className="w-full min-h-[52px] rounded-xl border border-[#C9C0B1] px-4 text-lg disabled:bg-[#F3EFE6]"
          />
        </label>

        {isAdmin && (
          <button
            type="submit"
            disabled={saving || !isOnline}
            className="min-h-[56px] rounded-2xl bg-[#1B3B6F] px-6 py-3 text-lg font-bold text-white hover:bg-[#132B52] disabled:opacity-50 inline-flex items-center gap-2"
          >
            <Save className="h-5 w-5" aria-hidden="true" />
            <span>{saving ? 'Salvando...' : 'Salvar informações'}</span>
          </button>
        )}
      </form>

      {/* Users Management (Admin Only) */}
      {isAdmin && (
        <section className="rounded-3xl border border-[#E3DDD1] bg-white p-6 space-y-4">
          <h2 className="font-heading text-2xl font-bold text-[#1B3B6F] flex items-center gap-2">
            <Users className="h-6 w-6" aria-hidden="true" />
            <span>Pessoas com acesso à secretaria</span>
          </h2>
          <div className="space-y-3">
            {users.map((u) => (
              <div
                key={u.id}
                className="rounded-2xl border border-[#E3DDD1] bg-[#FAF8F3] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-lg font-bold text-[#1D2430]">{u.name}</p>
                  <p className="text-sm text-[#4B5565]">
                    {u.role === 'admin' ? 'Administrador responsável' : 'Secretaria'} ·{' '}
                    {u.active ? 'Acesso ativo' : 'Acesso revogado'}
                  </p>
                  {u.lastAccessAt && (
                    <p className="text-xs text-[#4B5565]">
                      Último acesso: {formatDateTimeBr(u.lastAccessAt)}
                    </p>
                  )}
                </div>

                {u.id !== session?.userId && (
                  <button
                    type="button"
                    disabled={!isOnline}
                    onClick={() => void handleToggleUser(u.id)}
                    className={`min-h-[48px] rounded-xl px-4 py-2 text-base font-bold border ${
                      u.active
                        ? 'border-rose-300 bg-white text-rose-800 hover:bg-rose-50'
                        : 'border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50'
                    }`}
                  >
                    {u.active ? 'Revogar acesso' : 'Reativar acesso'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* JSON Export / Import for Multi-Church Onboarding */}
      {isAdmin && (
        <section className="rounded-3xl border border-[#E3DDD1] bg-white p-6 space-y-4">
          <h2 className="font-heading text-2xl font-bold text-[#1B3B6F]">
            Modelo JSON da Igreja
          </h2>
          <p className="text-base text-[#3D4654]">
            Exporte toda a configuração desta igreja em JSON ou importe um arquivo JSON para
            configurar rapidamente outra paróquia da cidade.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleExportJson()}
              className="min-h-[52px] rounded-2xl border-2 border-[#1B3B6F] bg-white px-5 py-2.5 text-base font-bold text-[#1B3B6F] hover:bg-[#E9EFF7] inline-flex items-center gap-2"
            >
              <Download className="h-5 w-5" aria-hidden="true" />
              <span>Baixar JSON desta igreja</span>
            </button>
            <button
              type="button"
              disabled={!isOnline}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[52px] rounded-2xl bg-[#1B3B6F] px-5 py-2.5 text-base font-bold text-white hover:bg-[#132B52] disabled:opacity-50 inline-flex items-center gap-2"
            >
              <Upload className="h-5 w-5" aria-hidden="true" />
              <span>Importar JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportJsonFile(e)}
              className="hidden"
            />
          </div>
        </section>
      )}

      {/* Session Info */}
      {session && (
        <section className="rounded-2xl border border-[#E3DDD1] bg-[#F3EFE6] p-5 text-sm text-[#4B5565] space-y-1">
          <p className="font-bold text-[#1B3B6F] flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Sessão demonstrativa ativa</span>
          </p>
          <p>Conectado como: {session.userName}</p>
          <p>Válida até: {formatDateTimeBr(session.expiresAt)}</p>
        </section>
      )}
    </div>
  );
}
