import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { DashboardChartsProps } from './DashboardCharts';

const DashboardCharts = lazy(() =>
  import('./DashboardCharts').then(({ DashboardCharts: Charts }) => ({ default: Charts }))
);

export const DeferredDashboardCharts: React.FC<DashboardChartsProps> = (props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isNearViewport, setIsNearViewport] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (!('IntersectionObserver' in window)) {
      setIsNearViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          setIsNearViewport(true);
        }
      },
      { rootMargin: '200px 0px' }
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="min-h-[1240px] lg:min-h-[700px]">
      {isNearViewport && (
        <Suspense fallback={null}>
          <DashboardCharts {...props} />
        </Suspense>
      )}
    </div>
  );
};
