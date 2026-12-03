import React, { lazy, Suspense, useCallback, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ConfirmModal } from './components/ui/ConfirmModal';
import { ToastContainer } from './components/ui/ToastContainer';
import { useApp } from './context/AppContext';

import { DashboardPage } from './pages/DashboardPage';

const StudySessionModal = lazy(() =>
  import('./components/modals/QuickActionModals').then(({ StudySessionModal: Modal }) => ({ default: Modal }))
);

const SyllabusPage = lazy(() =>
  import('./pages/SyllabusPage').then(({ SyllabusPage }) => ({ default: SyllabusPage }))
);
const StudySessionsPage = lazy(() =>
  import('./pages/StudySessionsPage').then(({ StudySessionsPage }) => ({ default: StudySessionsPage }))
);
const DailyTasksPage = lazy(() =>
  import('./pages/DailyTasksPage').then(({ DailyTasksPage }) => ({ default: DailyTasksPage }))
);
const BacklogPage = lazy(() =>
  import('./pages/BacklogPage').then(({ BacklogPage }) => ({ default: BacklogPage }))
);
const RevisionPlannerPage = lazy(() =>
  import('./pages/RevisionPlannerPage').then(({ RevisionPlannerPage }) => ({ default: RevisionPlannerPage }))
);
const MockTestsPage = lazy(() =>
  import('./pages/MockTestsPage').then(({ MockTestsPage }) => ({ default: MockTestsPage }))
);
const MockExamPage = lazy(() =>
  import('./pages/MockExamPage').then(({ MockExamPage }) => ({ default: MockExamPage }))
);
const HabitTrackerPage = lazy(() =>
  import('./pages/HabitTrackerPage').then(({ HabitTrackerPage }) => ({ default: HabitTrackerPage }))
);
const CalendarPage = lazy(() =>
  import('./pages/CalendarPage').then(({ CalendarPage }) => ({ default: CalendarPage }))
);
const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then(({ AnalyticsPage }) => ({ default: AnalyticsPage }))
);
const NotesPage = lazy(() =>
  import('./pages/NotesPage').then(({ NotesPage }) => ({ default: NotesPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then(({ SettingsPage }) => ({ default: SettingsPage }))
);

const AppShell: React.FC = () => {
  const { data } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [quickStudyOpen, setQuickStudyOpen] = useState(false);
  const openMobileMenu = useCallback(() => setMobileMenuOpen(true), []);
  const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);

  return (
    <div data-theme={data.settings.theme || 'light'} className="min-h-screen flex overflow-x-hidden theme-root">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-blue-700 focus:shadow-lg"
      >
        Skip to main content
      </a>
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={closeMobileMenu}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ease-out ${
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-64'
        }`}
      >
        <TopBar
          onOpenMobileMenu={openMobileMenu}
          mobileMenuOpen={mobileMenuOpen}
          onQuickLogStudy={() => setQuickStudyOpen(true)}
        />

        <main id="main-content" className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Suspense
            fallback={
              <div role="status" className="p-6 text-sm text-slate-500">
                Loading page...
              </div>
            }
          >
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
          </Suspense>
        </main>
      </div>

      {quickStudyOpen && (
        <Suspense fallback={null}>
          <StudySessionModal open onClose={() => setQuickStudyOpen(false)} />
        </Suspense>
      )}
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
