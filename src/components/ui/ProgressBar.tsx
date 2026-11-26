import React from 'react';

interface ProgressBarProps {
  value: number; // 0 to 100
  tone?: 'blue' | 'green' | 'amber' | 'red' | 'slate';
  height?: 'sm' | 'md';
  showLabel?: boolean;
}

const BAR_COLORS: Record<NonNullable<ProgressBarProps['tone']>, string> = {
  blue: 'bg-blue-600',
  green: 'bg-emerald-600',
  amber: 'bg-amber-500',
  red: 'bg-red-600',
  slate: 'bg-slate-700',
};

export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  tone = 'blue',
  height = 'md',
  showLabel = false,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const hClass = height === 'sm' ? 'h-1.5' : 'h-2';

  return (
    <div className="flex items-center gap-3 w-full">
      <div className={`flex-1 bg-slate-100 rounded-full overflow-hidden ${hClass}`}>
        <div
          className={`${BAR_COLORS[tone]} ${hClass} rounded-full transition-all duration-300 ease-out`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel && (
        <span className="text-xs font-mono tabular-nums font-medium text-slate-700 w-10 text-right shrink-0">
          {clamped}%
        </span>
      )}
    </div>
  );
};
