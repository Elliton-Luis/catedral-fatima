import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, LogOut, ShieldCheck, WifiOff } from 'lucide-react';
import { useCathedral } from '../services/CathedralContext';

export function AdminLayout() {
  const { session, sessionLoading, isOnline, logout, showToast, activeChurch } = useCathedral();
  const location = useLocation();
  const navigate = useNavigate();

  if (sessionLoading) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] flex items-center justify-center p-6">
        <p className="text-lg text-[#1B3B6F] font-semibold">Carregando área da secretaria...</p>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/secretaria/entrar" state={{ from: location.pathname }} replace />;
  }

  const isAdminHome = location.pathname === '/secretaria';

  const handleLogout = async () => {
    await logout();
    showToast('Você saiu da área da secretaria.', 'info');
    navigate('/');
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-transparent text-[#171D26] admin-surface">
      {/* Demo environment reminder */}
      <div className="bg-[#132B52] text-[#FBF5E8] text-sm py-1.5 px-4 text-center">
        <span>Modo demonstrativo da Secretaria — alterações ficam salvas neste navegador.</span>
      </div>

      {/* Offline protection banner */}
      {!isOnline && (
        <div
          role="alert"
          className="bg-amber-100 border-b-2 border-amber-400 text-amber-950 px-4 py-3 text-base font-medium flex items-center justify-center gap-2"
        >
          <WifiOff className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>
            Sem conexão com a internet. Não é possível publicar alterações enquanto estiver offline.
          </span>
        </div>
      )}

      {/* Clean Admin Header */}
      <header className="sticky top-0 z-30 border-b border-[#E3DDD1] bg-white">
        <div className="mx-auto max-w-4xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {!isAdminHome ? (
              <Link
                to="/secretaria"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#E3DDD1] bg-[#FAF8F3] px-4 py-2 text-base font-semibold text-[#1B3B6F] hover:bg-[#E9EFF7]"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                <span>Voltar</span>
              </Link>
            ) : (
              <img
                src="/icons/icon.svg"
                alt=""
                className="h-10 w-10 rounded-xl shrink-0"
                aria-hidden="true"
              />
            )}
            <div>
              <p className="font-heading text-xl font-bold text-[#1B3B6F] leading-tight">
                Secretaria — {activeChurch.name}
              </p>
              <p className="text-sm text-[#4B5565] flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#A67C2E]" aria-hidden="true" />
                <span>
                  {session.userName} ({session.role === 'admin' ? 'Administrador' : 'Secretaria'})
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#E3DDD1] px-3.5 py-2 text-base font-medium text-[#1B3B6F] hover:bg-[#E9EFF7]"
            >
              <Eye className="h-5 w-5" aria-hidden="true" />
              <span className="hidden sm:inline">Ver página dos fiéis</span>
              <span className="sm:hidden">Fiéis</span>
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#E3DDD1] px-3.5 py-2 text-base font-medium text-[#4B5565] hover:bg-rose-50 hover:text-rose-900"
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-6 pb-24">
        <Outlet />
      </main>
    </div>
  );
}
