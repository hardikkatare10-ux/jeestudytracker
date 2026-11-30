import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ConfirmModal } from './components/ui/ConfirmModal';
import { ToastContainer } from './components/ui/ToastContainer';
import { StudySessionModal } from './components/modals/QuickActionModals';
import { useApp } from './context/AppContext';

import { DashboardPage } from './pages/DashboardPage';
import { SyllabusPage } from './pages/SyllabusPage';
import { StudySessionsPage } from './pages/StudySessionsPage';
import { DailyTasksPage } from './pages/DailyTasksPage';
import { BacklogPage } from './pages/BacklogPage';
import { RevisionPlannerPage } from './pages/RevisionPlannerPage';
import { MockTestsPage } from './pages/MockTestsPage';
import { MockExamPage } from './pages/MockExamPage';
import { HabitTrackerPage } from './pages/HabitTrackerPage';
import { CalendarPage } from './pages/CalendarPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { NotesPage } from './pages/NotesPage';
import { SettingsPage } from './pages/SettingsPage';

const AppShell: React.FC = () => {
  const { data } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [quickStudyOpen, setQuickStudyOpen] = useState(false);

  return (
    <div data-theme={data.settings.theme || 'light'} className="min-h-screen bg-[#F1F5F9] text-[#0F172A] flex overflow-x-hidden theme-root">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ease-out ${
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-64'
        }`}
      >
        <TopBar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onQuickLogStudy={() => setQuickStudyOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/syllabus" element={<SyllabusPage />} />
            <Route path="/sessions" element={<StudySessionsPage />} />
            <Route path="/tasks" element={<DailyTasksPage />} />
            <Route path="/backlog" element={<BacklogPage />} />
            <Route path="/revisions" element={<RevisionPlannerPage />} />
            <Route path="/mock-tests" element={<MockTestsPage />} />
            <Route path="/mock-exam" element={<MockExamPage />} />
            <Route path="/habits" element={<HabitTrackerPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/notes" element={<NotesPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      <StudySessionModal open={quickStudyOpen} onClose={() => setQuickStudyOpen(false)} />
      <ConfirmModal />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </BrowserRouter>
  );
}
