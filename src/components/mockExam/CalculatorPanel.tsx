import React, { useEffect, useId, useRef, useState } from 'react';
import { Delete, Equal, X } from 'lucide-react';
import { evaluateCalculatorExpression } from '../../utils/mockExam';

interface CalculatorPanelProps {
  open: boolean;
  onClose: () => void;
}

const calculatorKeys = [
  ['(', ')', '%', 'C'],
  ['7', '8', '9', '/'],
  ['4', '5', '6', '*'],
  ['1', '2', '3', '-'],
  ['0', '.', '⌫', '+'],
];

export const CalculatorPanel: React.FC<CalculatorPanelProps> = ({ open, onClose }) => {
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const [expression, setExpression] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState('');

  const clear = () => {
    setExpression('');
    setResult(null);
    setError('');
  };

  const append = (value: string) => {
    setExpression((current) => {
      const startNew = result !== null && /[\d.(]/.test(value);
      const base = result === null ? current : startNew ? '' : result;
      return `${base}${value}`;
    });
    setResult(null);
    setError('');
  };

  const backspace = () => {
    setExpression((current) => (result ?? current).slice(0, -1));
    setResult(null);
    setError('');
  };

  const calculate = () => {
    try {
      const value = evaluateCalculatorExpression(expression);
      setResult(String(Number(value.toPrecision(12))));
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not calculate this expression.');
      setResult(null);
    }
  };

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();
    const handleTab = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const focusable = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])') || []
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
    };
    window.addEventListener('keydown', handleTab);
    return () => {
      window.removeEventListener('keydown', handleTab);
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }

      if (/^[\d.+\-*/()%]$/.test(event.key)) {
        event.preventDefault();
        append(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        backspace();
      } else if (event.key === 'Enter' || event.key === '=') {
        event.preventDefault();
        calculate();
      } else if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/35 p-3 sm:items-center">
      <section
        ref={dialogRef}
        className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        aria-labelledby={titleId}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h2 id={titleId} className="text-sm font-bold text-slate-900">Basic calculator</h2>
            <p className="text-[11px] text-slate-500">Keyboard: numbers, operators, Enter, Backspace</p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            aria-label="Close calculator"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4">
          <div className="mb-3 min-h-24 rounded-xl bg-slate-950 px-4 py-3 text-right text-white">
            <div className="min-h-6 break-all font-mono text-sm text-slate-300">{expression || '0'}</div>
            <div className="mt-1 min-h-8 break-all font-mono text-2xl font-semibold" aria-live="polite">
              {error ? <span className="text-sm text-rose-300">{error}</span> : result ?? ''}
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {calculatorKeys.flat().map((key) => {
              const isClear = key === 'C';
              const isBackspace = key === '⌫';
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    if (isClear) clear();
                    else if (isBackspace) backspace();
                    else append(key);
                  }}
                  className={`min-h-12 rounded-lg text-base font-semibold transition-colors ${
                    isClear || isBackspace
                      ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      : 'bg-slate-50 text-slate-900 hover:bg-blue-50 hover:text-blue-700'
                  }`}
                  aria-label={isClear ? 'Clear calculator' : isBackspace ? 'Backspace' : key}
                >
                  {isBackspace ? <Delete className="mx-auto h-4 w-4" /> : key}
                </button>
              );
            })}
            <button
              type="button"
              onClick={calculate}
              className="col-span-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-blue-600 font-semibold text-white hover:bg-blue-700"
            >
              <Equal className="h-4 w-4" />
              Calculate
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
