import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, Plus, Pause, Play, Clock } from 'lucide-react';
import { useApp, useElapsedTimerSeconds } from '../../context/AppContext';
import { formatTimerHMS } from '../../utils/dateUtils';
import { NAV_ITEMS } from './Sidebar';

interface TopBarProps {
  onOpenMobileMenu: () => void;
  mobileMenuOpen: boolean;
  onQuickLogStudy: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileMenu, mobileMenuOpen, onQuickLogStudy }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const elapsedTimerSeconds = useElapsedTimerSeconds();
  const { data, pauseTimer, resumeTimer } = useApp();

  const currentNav = NAV_ITEMS.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
  );
  const isMockExamRoute = location.pathname === '/mock-exam';
  const pageTitle = isMockExamRoute ? 'Timed Mock Exam' : currentNav?.label || 'Dashboard';
  const PageHeading = isMockExamRoute ? 'p' : 'h1';

  const isTimerActive = data.timer.status !== 'idle';

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          aria-label="Open navigation menu"
          aria-expanded={mobileMenuOpen}
          aria-controls="primary-navigation"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <PageHeading className="font-display text-base sm:text-lg font-semibold text-slate-900 truncate">
            {pageTitle}
          </PageHeading>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <div
          className={`flex h-9 min-w-[9rem] items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 ${
            isTimerActive ? '' : 'invisible'
          }`}
          aria-hidden={!isTimerActive}
        >
          {isTimerActive && (
            <>
              <button
                type="button"
                onClick={() => navigate('/sessions')}
                className="flex items-center gap-1.5 text-xs font-mono tabular-nums font-semibold text-blue-700 whitespace-nowrap"
                title="Open Study Timer"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{formatTimerHMS(elapsedTimerSeconds)}</span>
              </button>
              <button
                type="button"
                onClick={data.timer.status === 'running' ? pauseTimer : resumeTimer}
                className={`p-1 rounded transition-colors ${data.timer.status === 'running' ? 'timer-pause' : 'timer-start'}`}
                aria-label={data.timer.status === 'running' ? 'Pause timer' : 'Resume timer'}
                title={data.timer.status === 'running' ? 'Pause timer' : 'Resume timer'}
              >
                {data.timer.status === 'running' ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onQuickLogStudy}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
        >
          <Plus className="w-4 h-4" />
          <span>Log Study</span>
        </button>
      </div>
    </header>
  );
};
