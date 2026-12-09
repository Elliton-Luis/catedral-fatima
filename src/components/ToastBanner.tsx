import { CheckCircle2, Info, RotateCcw, X, XCircle } from 'lucide-react';
import { useCathedral } from '../services/CathedralContext';

export function ToastBanner() {
  const { toast, dismissToast, handleUndo } = useCathedral();
  if (!toast) return null;

  const toneClasses =
    toast.tone === 'error'
      ? 'bg-rose-900 text-white border-rose-700'
      : toast.tone === 'info'
        ? 'bg-[#1B3B6F] text-white border-[#2E5594]'
        : 'bg-emerald-900 text-white border-emerald-700';

  const Icon =
    toast.tone === 'error' ? XCircle : toast.tone === 'info' ? Info : CheckCircle2;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] left-1/2 z-50 w-[min(94vw,32rem)] -translate-x-1/2 md:bottom-6"
    >
      <div
        className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 shadow-lg ${toneClasses}`}
      >
        <div className="flex items-center gap-2.5 text-base font-medium">
          <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="whitespace-pre-line">{toast.text}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {toast.undoAuditId && (
            <button
              type="button"
              onClick={() => void handleUndo(toast.undoAuditId!)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-sm font-semibold text-white hover:bg-white/25"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Desfazer</span>
            </button>
          )}
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Fechar aviso"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg hover:bg-white/15"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
