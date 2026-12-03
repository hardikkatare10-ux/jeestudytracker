import React, { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  Clock,
  CheckSquare,
  Layers,
  RotateCcw,
  FileSpreadsheet,
  Flame,
  CalendarDays,
  BarChart3,
  StickyNote,
  Settings,
  X,
  ChevronLeft,
  ChevronRight,
  Compass,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatStudyHours } from '../../utils/dateUtils';

export const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/syllabus', label: 'Syllabus Tracker', icon: BookOpen },
  { to: '/sessions', label: 'Study Sessions', icon: Clock },
  { to: '/tasks', label: 'Daily Tasks', icon: CheckSquare },
  { to: '/backlog', label: 'Backlog Manager', icon: Layers },
  { to: '/revisions', label: 'Revision Planner', icon: RotateCcw },
  { to: '/mock-tests', label: 'Mock Tests', icon: FileSpreadsheet },
  { to: '/habits', label: 'Habit Tracker', icon: Flame },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/notes', label: 'Notes', icon: StickyNote },
  { to: '/settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  mobileOpen,
  onCloseMobile,
  collapsed,
  onToggleCollapse,
}) => {
  const { data } = useApp();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => window.matchMedia('(max-width: 1023px)').matches
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 1023px)');
    const updateViewport = () => setIsMobileViewport(mediaQuery.matches);
    mediaQuery.addEventListener('change', updateViewport);
    return () => mediaQuery.removeEventListener('change', updateViewport);
  }, []);

  useEffect(() => {
    if (!mobileOpen || !isMobileViewport) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();
    return () => {
      if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
    };
  }, [mobileOpen, isMobileViewport]);

  return (
    <>
      {/* Mobile / Tablet backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        id="primary-navigation"
        className={`fixed top-0 left-0 z-50 h-full bg-white border-r border-slate-200 flex flex-col transition-all duration-200 ease-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${collapsed ? 'lg:w-[76px] w-64' : 'w-64'}`}
        aria-label="Primary Sidebar Navigation"
        inert={isMobileViewport && !mobileOpen}
        onKeyDown={(event) => {
          if (!mobileOpen) return;
          if (event.key === 'Escape') {
            onCloseMobile();
            return;
          }
          if (event.key !== 'Tab') return;
          const focusable = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
          ).filter((element) => element.getClientRects().length > 0);
          if (!focusable.length) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 shrink-0">
          <NavLink
            to="/"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-display text-sm font-bold tracking-tight text-slate-900 truncate">
                  Mission IIT-JEE
                </div>
                <div className="text-[10px] font-medium tracking-wider text-slate-500 truncate">
                  You deserve the best version of yourself. Let's Get Started!
                </div>
              </div>
            )}
          </NavLink>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:inline-flex p-1.5 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onCloseMobile}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-50 text-blue-600'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                  } ${collapsed ? 'lg:justify-center lg:px-2' : ''}`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className={collapsed ? 'lg:hidden' : ''}>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Student Profile Summary Footer */}
        <div className="p-3 border-t border-slate-200 shrink-0">
          <div className={`flex items-center gap-2.5 px-2 py-1.5 ${collapsed ? 'lg:justify-center' : ''}`}>
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 font-display font-semibold text-xs flex items-center justify-center shrink-0">
              {(data.settings.studentName || 'JA')
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 truncate">
                  {data.settings.studentName || 'JEE Aspirant'}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  Target JEE {data.settings.targetExamYear} · {formatStudyHours(data.settings.dailyStudyTargetHours)}/day
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
