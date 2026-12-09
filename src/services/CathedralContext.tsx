import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ChurchSummary, Session, UserRole } from '../domain/models';
import { DEFAULT_CHURCH_ID, getAvailableChurches } from '../domain/seed';
import { mockApi, MockApiError } from './mockApi';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
  undoAuditId?: string;
}

interface CathedralContextValue {
  activeChurchId: string;
  churches: ChurchSummary[];
  activeChurch: ChurchSummary;
  switchChurch: (churchId: string) => Promise<void>;
  session: Session | null;
  sessionLoading: boolean;
  isOnline: boolean;
  revision: number;
  toast: ToastMessage | null;
  dismissToast: () => void;
  showToast: (text: string, tone?: 'success' | 'error' | 'info', undoAuditId?: string) => void;
  login: (role: UserRole) => Promise<Session>;
  reauthenticate: () => Promise<Session>;
  logout: () => Promise<void>;
  handleUndo: (auditId: string) => Promise<void>;
  triggerRefresh: () => void;
}

const CathedralContext = createContext<CathedralContextValue | null>(null);

export function CathedralProvider({ children }: { children: React.ReactNode }) {
  const [churches, setChurches] = useState<ChurchSummary[]>(() => getAvailableChurches());
  const [activeChurchId, setActiveChurchId] = useState<string>(DEFAULT_CHURCH_ID);
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [revision, setRevision] = useState(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const loadSession = useCallback(async () => {
    try {
      const s = await mockApi.getSession();
      setSession(s);
    } finally {
      setSessionLoading(false);
    }
  }, []);

  const loadChurches = useCallback(async () => {
    const res = await mockApi.getChurches();
    setChurches(res.churches);
    setActiveChurchId(res.activeChurchId);
  }, []);

  useEffect(() => {
    void loadChurches();
    void loadSession();
    const unsub = mockApi.subscribe((reason) => {
      setRevision((r) => r + 1);
      if (reason === 'session' || reason === 'church') {
        void loadSession();
      }
      if (reason === 'church') {
        void loadChurches();
      }
    });
    return unsub;
  }, [loadChurches, loadSession]);

  const activeChurch =
    churches.find((c) => c.id === activeChurchId) ??
    churches[0] ?? {
      id: DEFAULT_CHURCH_ID,
      slug: DEFAULT_CHURCH_ID,
      name: 'Catedral Nossa Senhora de Fátima',
      shortName: 'Catedral',
      cityState: 'Paulo Afonso — BA',
    };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = `${activeChurch.name} — Central de Informações`;
    }
  }, [activeChurch.name]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const ms = toast.undoAuditId ? 9000 : toast.text.includes('\n') ? 15000 : 5000;
    const timer = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, ms);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback(
    (text: string, tone: 'success' | 'error' | 'info' = 'success', undoAuditId?: string) => {
      setToast({
        id: `${Date.now()}_${Math.random()}`,
        tone,
        text,
        undoAuditId,
      });
    },
    []
  );

  const dismissToast = useCallback(() => setToast(null), []);

  const switchChurch = useCallback(
    async (churchId: string) => {
      await mockApi.switchChurch(churchId);
      setActiveChurchId(churchId);
      await loadSession();
      const target = churches.find((c) => c.id === churchId);
      if (target) {
        showToast(`Exibindo: ${target.name}`, 'info');
      }
    },
    [churches, loadSession, showToast]
  );

  const login = useCallback(async (role: UserRole) => {
    const s = await mockApi.loginWithPasskeyDemo(role);
    setSession(s);
    return s;
  }, []);

  const reauthenticate = useCallback(async () => {
    const s = await mockApi.reauthenticate();
    setSession(s);
    return s;
  }, []);

  const logout = useCallback(async () => {
    await mockApi.logout();
    setSession(null);
  }, []);

  const handleUndo = useCallback(
    async (auditId: string) => {
      try {
        await mockApi.undoAuditLog(auditId);
        showToast('Alteração desfeita com sucesso.', 'info');
      } catch (err) {
        const msg = err instanceof MockApiError ? err.message : 'Não foi possível desfazer agora.';
        showToast(msg, 'error');
      }
    },
    [showToast]
  );

  const triggerRefresh = useCallback(() => {
    setRevision((r) => r + 1);
  }, []);

  return (
    <CathedralContext.Provider
      value={{
        activeChurchId,
        churches,
        activeChurch,
        switchChurch,
        session,
        sessionLoading,
        isOnline,
        revision,
        toast,
        dismissToast,
        showToast,
        login,
        reauthenticate,
        logout,
        handleUndo,
        triggerRefresh,
      }}
    >
      {children}
    </CathedralContext.Provider>
  );
}

export function useCathedral(): CathedralContextValue {
  const ctx = useContext(CathedralContext);
  if (!ctx) {
    throw new Error('useCathedral deve ser usado dentro de CathedralProvider.');
  }
  return ctx;
}
