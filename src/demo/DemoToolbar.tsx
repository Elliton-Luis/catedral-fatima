import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarPlus,
  Clock,
  Eye,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  WifiOff,
  X,
} from 'lucide-react';
import { formatDateTimeBr } from '../domain/dateUtils';
import { mockApi } from '../services/mockApi';
import { useCathedral } from '../services/CathedralContext';

/**
 * Ferramenta isolada e exclusiva do MVP demonstrativo.
 * Para produção, basta remover este componente de App.tsx.
 */
export function DemoToolbar() {
  const { login, showToast, revision, triggerRefresh, activeChurchId, churches, switchChurch } =
    useCathedral();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [nowIso, setNowIso] = useState('');
  const [simulateFailure, setSimulateFailure] = useState(mockApi.getSimulateFailure());

  useEffect(() => {
    let active = true;
    mockApi.getCurrentNowIso().then((iso) => {
      if (active) setNowIso(iso);
    });
    setSimulateFailure(mockApi.getSimulateFailure());
    return () => {
      active = false;
    };
  }, [revision, open]);

  const enterAs = async (role: 'secretaria' | 'admin') => {
    const prevFailure = mockApi.getSimulateFailure();
    if (prevFailure) mockApi.setSimulateFailure(false);
    try {
      await login(role);
      showToast(
        role === 'admin'
          ? 'Modo demonstração: entrou como Administrador.'
          : 'Modo demonstração: entrou como Secretaria.',
        'info'
      );
      setOpen(false);
      navigate('/secretaria');
    } finally {
      if (prevFailure) mockApi.setSimulateFailure(true);
    }
  };

  const handleAdvanceDay = async () => {
    await mockApi.advanceDemoTime(24 * 60 * 60 * 1000);
    showToast('Relógio de demonstração avançado em +1 dia.', 'info');
  };

  const handleAdvanceHours = async () => {
    await mockApi.advanceDemoTime(4 * 60 * 60 * 1000);
    showToast('Relógio de demonstração avançado em +4 horas.', 'info');
  };

  const handleToggleFailure = () => {
    const next = !simulateFailure;
    mockApi.setSimulateFailure(next);
    setSimulateFailure(next);
    triggerRefresh();
    showToast(
      next ? 'Simulação de falha de comunicação ativada.' : 'Simulação de falha desativada.',
      'info'
    );
  };

  const handleReset = async () => {
    await mockApi.resetDemoData();
    setSimulateFailure(false);
    showToast('Dados iniciais de demonstração restaurados.', 'success');
    setOpen(false);
  };

  return (
    <div className="fixed bottom-[calc(74px+env(safe-area-inset-bottom,0px))] right-3 z-40 md:bottom-4 md:right-4">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir ferramentas do Modo Demonstração"
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#C5A059] bg-[#132B52] px-3 py-1.5 text-xs sm:text-sm font-semibold text-[#FBF5E8] shadow-md hover:bg-[#1B3B6F]"
        >
          <SlidersHorizontal className="h-4 w-4 text-[#C5A059]" aria-hidden="true" />
          <span>Modo Demo</span>
        </button>
      ) : (
        <aside
          aria-label="Ferramentas do Modo Demonstração"
          className="w-[min(92vw,22rem)] max-h-[calc(100dvh-110px)] overflow-y-auto rounded-2xl border-2 border-[#C5A059] bg-[#132B52] p-4 text-[#FAF8F3] shadow-xl space-y-3"
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2">
            <div>
              <p className="text-sm font-bold text-[#FBF5E8]">Modo Demonstração (MVP)</p>
              {nowIso && (
                <p className="text-xs text-blue-200">Data simulada: {formatDateTimeBr(nowIso)}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fechar Modo Demonstração"
              className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-white/10 inline-flex items-center justify-center"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 text-sm">
            {churches.length > 1 && (
              <label className="space-y-1 pb-1">
                <span className="text-xs font-semibold text-blue-200">Igreja ativa:</span>
                <select
                  value={activeChurchId}
                  onChange={(e) => void switchChurch(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-white/20 bg-white/10 px-3 text-sm font-semibold text-white"
                >
                  {churches.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#132B52] text-white">
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              onClick={() => void enterAs('secretaria')}
              className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-left font-semibold flex items-center gap-2"
            >
              <UserCheck className="h-4 w-4 text-[#C5A059]" aria-hidden="true" />
              <span>Entrar como secretaria</span>
            </button>

            <button
              type="button"
              onClick={() => void enterAs('admin')}
              className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-left font-semibold flex items-center gap-2"
            >
              <ShieldCheck className="h-4 w-4 text-[#C5A059]" aria-hidden="true" />
              <span>Entrar como administrador</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/');
              }}
              className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-left font-semibold flex items-center gap-2"
            >
              <Eye className="h-4 w-4 text-[#C5A059]" aria-hidden="true" />
              <span>Retornar à visão dos fiéis</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleAdvanceDay()}
                className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-left font-semibold flex items-center gap-1.5"
              >
                <CalendarPlus className="h-4 w-4 text-[#C5A059]" aria-hidden="true" />
                <span>Avançar +1 dia</span>
              </button>
              <button
                type="button"
                onClick={() => void handleAdvanceHours()}
                className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-left font-semibold flex items-center gap-1.5"
              >
                <Clock className="h-4 w-4 text-[#C5A059]" aria-hidden="true" />
                <span>Avançar +4h</span>
              </button>
            </div>

            <button
              type="button"
              aria-pressed={simulateFailure}
              onClick={handleToggleFailure}
              className={`min-h-[44px] rounded-xl px-3 py-2 text-left font-semibold flex items-center gap-2 ${
                simulateFailure
                  ? 'bg-rose-700 text-white'
                  : 'bg-white/10 hover:bg-white/20 text-[#FAF8F3]'
              }`}
            >
              <WifiOff className="h-4 w-4" aria-hidden="true" />
              <span>
                {simulateFailure
                  ? 'Falha de comunicação: ATIVA'
                  : 'Simular falha de comunicação'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleReset()}
              className="min-h-[44px] rounded-xl border border-[#C5A059]/60 bg-[#A67C2E]/20 hover:bg-[#A67C2E]/40 px-3 py-2 text-left font-semibold flex items-center gap-2"
            >
              <RotateCcw className="h-4 w-4 text-[#FBF5E8]" aria-hidden="true" />
              <span>Restaurar dados iniciais</span>
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
