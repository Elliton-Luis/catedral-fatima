import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'catedral_pwa_banner_dismissed_v1';

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosTip, setShowIosTip] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.sessionStorage.getItem(DISMISS_KEY) === '1';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setDeferredPrompt(null);
      setShowIosTip(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    // Detect iOS Safari (which does not fire beforeinstallprompt)
    const ua = window.navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    if (isIos && isSafari) {
      setShowIosTip(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (dismissed || (!deferredPrompt && !showIosTip)) return null;

  const handleDismiss = () => {
    setDismissed(true);
    window.sessionStorage.setItem(DISMISS_KEY, '1');
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  return (
    <div className="bg-[#E9EFF7] border-b border-[#C6D5EB] text-[#171D26] px-4 py-2.5">
      <div className="mx-auto max-w-4xl flex items-center justify-between gap-3">
        {deferredPrompt ? (
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <p className="text-sm sm:text-base font-medium">
              Coloque a Catedral na tela inicial do seu celular para abrir com um toque.
            </p>
            <button
              type="button"
              onClick={() => void handleInstall()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#1B3B6F] px-4 py-2 text-sm font-bold text-white hover:bg-[#132B52]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Instalar aplicativo</span>
            </button>
          </div>
        ) : (
          <p className="text-sm sm:text-base flex items-center gap-2 flex-1">
            <Share className="h-4 w-4 shrink-0 text-[#1B3B6F]" aria-hidden="true" />
            <span>
              Para colocar na tela do iPhone: toque em <strong>Compartilhar</strong> e depois em{' '}
              <strong>Adicionar à Tela de Início</strong>.
            </span>
          </p>
        )}

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Fechar aviso de instalação"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#3D4654] hover:bg-white/60"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
