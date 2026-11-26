import React from 'react';
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((t) => {
        const Icon =
          t.tone === 'success'
            ? CheckCircle2
            : t.tone === 'warning'
            ? AlertTriangle
            : t.tone === 'error'
            ? XCircle
            : Info;
        const iconColor =
          t.tone === 'success'
            ? 'text-emerald-600'
            : t.tone === 'warning'
            ? 'text-amber-600'
            : t.tone === 'error'
            ? 'text-red-600'
            : 'text-blue-600';

        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-md text-sm text-slate-900"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
              <span className="truncate font-medium">{t.text}</span>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-slate-400 hover:text-slate-700 p-1 rounded"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
