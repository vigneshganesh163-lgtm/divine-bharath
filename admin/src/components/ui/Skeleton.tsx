export function SkeletonLine({ width = '100%', height = 14 }: { width?: string; height?: number }) {
  return <span className="ui-skeleton" style={{ width, height }} aria-hidden="true" />;
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="ui-skeleton-wrap" role="status" aria-label="Loading table data">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="ui-skeleton-row">
          {Array.from({ length: cols }).map((__, cIdx) => (
            <span
              key={cIdx}
              className="ui-skeleton"
              style={{
                width: cIdx === 0 ? '22%' : cIdx === cols - 1 ? '12%' : '18%',
                height: 15
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function CardGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="ui-kpi-grid" role="status" aria-label="Loading overview metrics">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="ui-stat-card">
          <SkeletonLine width="48%" height={12} />
          <SkeletonLine width="34%" height={28} />
          <SkeletonLine width="72%" height={12} />
        </div>
      ))}
    </div>
  );
}
