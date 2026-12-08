import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CathedralProvider } from './services/CathedralContext';
import { PublicLayout } from './components/PublicLayout';
import { AdminLayout } from './components/AdminLayout';
import { ToastBanner } from './components/ToastBanner';
import { HomePage } from './pages/public/HomePage';
import { CalendarPage } from './pages/public/CalendarPage';
import { AnnouncementsPage } from './pages/public/AnnouncementsPage';
import { ContactPage } from './pages/public/ContactPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminHomePage } from './pages/admin/AdminHomePage';
import { AdminOpeningPage } from './pages/admin/AdminOpeningPage';
import { AdminConfessionConfirmPage } from './pages/admin/AdminConfessionConfirmPage';
import { AdminAnnouncementsPage } from './pages/admin/AdminAnnouncementsPage';
import { AdminSchedulesPage } from './pages/admin/AdminSchedulesPage';
import { AdminCalendarPage } from './pages/admin/AdminCalendarPage';
import { AdminHistoryPage } from './pages/admin/AdminHistoryPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { DemoToolbar } from './demo/DemoToolbar';

export function App() {
  return (
    <CathedralProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Interface */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/calendario" element={<CalendarPage />} />
            <Route path="/avisos" element={<AnnouncementsPage />} />
            <Route path="/contato" element={<ContactPage />} />
          </Route>

          {/* Admin Login */}
          <Route path="/secretaria/entrar" element={<AdminLoginPage />} />

          {/* Protected Admin Interface */}
          <Route path="/secretaria" element={<AdminLayout />}>
            <Route index element={<AdminHomePage />} />
            <Route path="funcionamento" element={<AdminOpeningPage />} />
            <Route path="confirmar/:occurrenceId" element={<AdminConfessionConfirmPage />} />
            <Route path="avisos" element={<AdminAnnouncementsPage />} />
            <Route path="horarios" element={<AdminSchedulesPage />} />
            <Route path="calendario" element={<AdminCalendarPage />} />
            <Route path="historico" element={<AdminHistoryPage />} />
            <Route path="configuracoes" element={<AdminSettingsPage />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>

        <ToastBanner />
        {/* Ferramenta isolada do MVP demonstrativo */}
        <DemoToolbar />
      </BrowserRouter>
    </CathedralProvider>
  );
}

export default App;
