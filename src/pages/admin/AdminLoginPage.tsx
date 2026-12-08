import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Fingerprint, ShieldCheck, UserCheck } from 'lucide-react';
import type { UserRole } from '../../domain/models';
import { useCathedral } from '../../services/CathedralContext';
import { MockApiError } from '../../services/mockApi';

export function AdminLoginPage() {
  const { login, showToast } = useCathedral();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/secretaria';

  const [authenticating, setAuthenticating] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>('secretaria');
  const [error, setError] = useState<string | null>(null);

  const handlePasskeyLogin = async (role: UserRole) => {
    setError(null);
    setAuthenticating(true);
    try {
      await new Promise((r) => setTimeout(r, 450));
      const session = await login(role);
      showToast(`Bem-vinda(o), ${session.userName}.`, 'success');
      navigate(from, { replace: true });
    } catch (err) {
      setError(
        err instanceof MockApiError
          ? err.message
          : 'Não foi possível entrar agora. Tente novamente.'
      );
    } finally {
      setAuthenticating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1D2430] flex flex-col justify-center px-4 py-10 admin-surface">
      <div className="mx-auto w-full max-w-md space-y-6">
        <Link
          to="/"
          className="inline-flex min-h-[48px] items-center gap-2 text-base font-semibold text-[#1B3B6F] hover:underline"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          <span>Voltar para a página dos fiéis</span>
        </Link>

        <div className="rounded-3xl border border-[#E3DDD1] bg-white p-7 sm:p-8 shadow-sm space-y-6">
          <div className="text-center space-y-3">
            <img
              src="/icons/icon.svg"
              alt=""
              className="h-16 w-16 mx-auto rounded-2xl shadow-xs"
              aria-hidden="true"
            />
            <div>
              <h1 className="font-heading text-3xl font-bold text-[#1B3B6F]">
                Catedral Nossa Senhora de Fátima
              </h1>
              <p className="text-base text-[#4B5565] mt-1">Acesso da Secretaria</p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#D4B475] bg-[#FBF5E8] p-4 text-sm text-[#6E4F16]">
            <p className="font-semibold">Acesso demonstrativo</p>
            <p className="mt-1">
              Simula a entrada com impressão digital, rosto ou PIN do aparelho. Nenhum dado
              biométrico real é coletado ou armazenado neste MVP.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-base text-rose-900"
            >
              {error}
            </div>
          )}

          {/* Profile selector for demonstration */}
          <fieldset className="space-y-2">
            <legend className="text-base font-semibold text-[#1D2430]">
              Escolha o perfil de demonstração:
            </legend>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => setSelectedRole('secretaria')}
                aria-pressed={selectedRole === 'secretaria'}
                className={`min-h-[56px] rounded-xl border-2 px-4 py-3 text-left flex items-center justify-between transition-colors ${
                  selectedRole === 'secretaria'
                    ? 'border-[#1B3B6F] bg-[#E9EFF7] text-[#1B3B6F]'
                    : 'border-[#E3DDD1] bg-white text-[#1D2430]'
                }`}
              >
                <div>
                  <p className="font-bold text-base">Secretaria</p>
                  <p className="text-sm text-[#4B5565]">
                    Confirmar confissões, abrir/fechar e publicar avisos
                  </p>
                </div>
                <UserCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setSelectedRole('admin')}
                aria-pressed={selectedRole === 'admin'}
                className={`min-h-[56px] rounded-xl border-2 px-4 py-3 text-left flex items-center justify-between transition-colors ${
                  selectedRole === 'admin'
                    ? 'border-[#1B3B6F] bg-[#E9EFF7] text-[#1B3B6F]'
                    : 'border-[#E3DDD1] bg-white text-[#1D2430]'
                }`}
              >
                <div>
                  <p className="font-bold text-base">Administrador responsável</p>
                  <p className="text-sm text-[#4B5565]">
                    Todas as permissões + restaurar avisos e configurações
                  </p>
                </div>
                <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </fieldset>

          <button
            type="button"
            disabled={authenticating}
            onClick={() => void handlePasskeyLogin(selectedRole)}
            className="w-full min-h-[60px] rounded-2xl bg-[#1B3B6F] px-6 py-4 text-lg font-bold text-white shadow-sm hover:bg-[#132B52] disabled:opacity-60 flex items-center justify-center gap-3"
          >
            <Fingerprint className="h-7 w-7 shrink-0" aria-hidden="true" />
            <span>{authenticating ? 'Verificando no aparelho...' : 'Entrar com segurança'}</span>
          </button>

          <div className="pt-2 border-t border-[#ECE6DA] text-center space-y-2">
            <p className="text-sm text-[#4B5565]">Ou use o acesso rápido demonstrativo:</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                disabled={authenticating}
                onClick={() => void handlePasskeyLogin('secretaria')}
                className="min-h-[44px] rounded-lg border border-[#E3DDD1] px-3.5 py-2 text-sm font-semibold text-[#1B3B6F] hover:bg-[#FAF8F3]"
              >
                Entrar como Secretaria
              </button>
              <button
                type="button"
                disabled={authenticating}
                onClick={() => void handlePasskeyLogin('admin')}
                className="min-h-[44px] rounded-lg border border-[#E3DDD1] px-3.5 py-2 text-sm font-semibold text-[#1B3B6F] hover:bg-[#FAF8F3]"
              >
                Entrar como Administrador
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
