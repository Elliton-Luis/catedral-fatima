import { Link, NavLink, Outlet } from 'react-router-dom';
import { Calendar, ChevronDown, Home, Megaphone, Phone, WifiOff } from 'lucide-react';
import { useCathedral } from '../services/CathedralContext';
import { PwaInstallBanner } from './PwaInstallBanner';

const navItems = [
  { to: '/', label: 'Início', icon: Home, end: true },
  { to: '/calendario', label: 'Calendário', icon: Calendar, end: false },
  { to: '/avisos', label: 'Avisos', icon: Megaphone, end: false },
  { to: '/contato', label: 'Contato', icon: Phone, end: false },
];

export function PublicLayout() {
  const { isOnline, activeChurch, churches, switchChurch } = useCathedral();

  return (
    <div className="min-h-[100dvh] flex flex-col bg-transparent text-[#171D26]">
      {/* Discreet demo ribbon + simple church switcher */}
      <div className="bg-[#132B52] text-[#FBF5E8] text-xs sm:text-sm py-1.5 px-4">
        <div className="mx-auto max-w-4xl flex flex-wrap items-center justify-between gap-2">
          <span>{activeChurch.diocese ?? activeChurch.cityState} · Demonstração</span>
          {churches.length > 1 && (
            <label className="inline-flex items-center gap-1.5">
              <span className="sr-only">Escolher igreja</span>
              <span className="relative inline-flex items-center">
                <select
                  aria-label="Trocar de igreja"
                  value={activeChurch.id}
                  onChange={(e) => void switchChurch(e.target.value)}
                  className="appearance-none rounded-lg border border-[#C5A059]/60 bg-[#1B3B6F] pl-2.5 pr-7 py-1 text-xs sm:text-sm font-semibold text-[#FBF5E8] cursor-pointer hover:bg-[#234987]"
                >
                  {churches.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#132B52] text-white">
                      {c.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[#FDE4A6]"
                  aria-hidden="true"
                />
              </span>
            </label>
          )}
        </div>
      </div>

      {/* PWA Install Banner (Android prompt / iOS tip, hidden once installed) */}
      <PwaInstallBanner />

      {/* Offline warning banner */}
      {!isOnline && (
        <div
          role="alert"
          className="bg-amber-100 border-b border-amber-300 text-amber-950 px-4 py-2.5 text-sm flex items-center justify-center gap-2"
        >
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Você está sem internet. Exibindo os últimos dados disponíveis — as informações podem
            estar desatualizadas.
          </span>
        </div>
      )}

      {/* Desktop & Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#D6DFEC] bg-[#EEF3FA]/92 backdrop-blur">
        <div className="mx-auto max-w-4xl px-4 py-3.5 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 min-h-[48px]">
            <img
              src="/icons/icon.svg"
              alt=""
              className="h-10 w-10 rounded-xl shadow-xs shrink-0"
              aria-hidden="true"
            />
            <div>
              <p className="font-heading text-xl sm:text-2xl font-bold leading-tight text-[#1B3B6F]">
                {activeChurch.name}
              </p>
              <p className="text-xs sm:text-sm text-[#4B5565]">
                {activeChurch.cityState} · Central de Informações
              </p>
            </div>
          </Link>

          <nav aria-label="Navegação principal" className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 py-2 text-base font-medium transition-colors ${
                    isActive
                      ? 'bg-[#1B3B6F] text-white'
                      : 'text-[#1D2430] hover:bg-[#E9EFF7] hover:text-[#1B3B6F]'
                  }`
                }
              >
                <item.icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-4xl px-4 py-6 pb-28 md:pb-12">
        <Outlet />
      </main>

      {/* Footer with discreet Secretaria access */}
      <footer className="border-t border-[#E3DDD1] bg-[#F3EFE6] pb-24 md:pb-8">
        <div className="mx-auto max-w-4xl px-4 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-[#4B5565]">
          <div>
            <p className="font-heading text-lg font-semibold text-[#1B3B6F]">
              {activeChurch.name}
            </p>
            <p>{activeChurch.cityState}</p>
          </div>
          <div className="flex items-center gap-4">
            <Link
              to="/secretaria"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-[#1B3B6F] underline underline-offset-4 hover:text-[#132B52]"
            >
              Acesso da Secretaria
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navegação móvel"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[#E3DDD1] bg-white shadow-[0_-2px_10px_rgba(23,29,38,0.06)] pb-safe"
      >
        <div className="grid grid-cols-4">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 h-[60px] text-xs font-semibold transition-colors ${
                  isActive
                    ? 'text-[#1B3B6F] border-t-2 border-[#1B3B6F] bg-[#E9EFF7]/40'
                    : 'text-[#4B5565] hover:text-[#1B3B6F]'
                }`
              }
            >
              <item.icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
