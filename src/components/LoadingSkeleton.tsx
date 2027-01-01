export function TableSkeleton({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]" aria-busy="true">
      <div className="border-b border-[#E2E8F0] bg-[#F5F7FA] px-4 py-3">
        <div className="h-3.5 w-48 animate-pulse rounded bg-slate-200" />
      </div>
      <div className="divide-y divide-[#E2E8F0]/70">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div key={rIdx} className="grid gap-4 px-4 py-3.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: columns }).map((__, cIdx) => (
              <div key={cIdx} className="h-4 animate-pulse rounded bg-slate-100" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function KpiGridSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
      aria-busy="true"
      aria-label="Memuat ringkasan indikator"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="h-9 w-9 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-3 w-12 animate-pulse rounded bg-slate-100" />
          </div>
          <div className="mt-4 h-7 w-16 animate-pulse rounded bg-slate-200" />
          <div className="mt-2 h-3 w-28 animate-pulse rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export function ShellLoadingFallback() {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center bg-[#F5F7FA] px-6 text-center"
      aria-busy="true"
      aria-label="Memuat ruang kerja ARFF SAGE"
    >
      <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-[#E2E8F0] border-t-[var(--color-brand-primary)]" />
      <p className="mt-4 text-sm font-semibold text-[var(--color-brand-primary)]">Memuat ARFF SAGE...</p>
      <p className="mt-1 text-xs text-[#667085]">Menyiapkan modul ruang kerja terotorisasi.</p>
    </div>
  );
}

export function RoutePageFallback() {
  return (
    <div
      className="space-y-5"
      aria-busy="true"
      aria-label="Memuat halaman"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-6 w-56 animate-pulse rounded bg-slate-200" />
          <div className="h-3.5 w-80 max-w-full animate-pulse rounded bg-slate-100" />
        </div>
        <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-100" />
      </div>
      <KpiGridSkeleton count={4} />
      <TableSkeleton rows={5} columns={4} />
    </div>
  );
}

