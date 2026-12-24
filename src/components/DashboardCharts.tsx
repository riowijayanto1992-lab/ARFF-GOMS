import { useState } from 'react';
import type { KnowledgeDashboardStats, RegulatoryDocument } from '../../shared/knowledgeTypes.ts';
import { regulatoryCategoryLabel } from '../../shared/knowledgeTypes.ts';

interface DonutSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

const BAR_COLORS = ['#0B1F3A', '#164E78', '#008B8B', '#00C8C8', '#2563EB', '#64748B'];

export function DocumentStatusDonutChart({
  stats,
  stateLabel,
}: {
  stats: KnowledgeDashboardStats | null;
  stateLabel?: string;
}) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  if (!stats) {
    return (
      <div className="flex h-full min-h-[260px] flex-col rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <h3 className="font-display text-sm font-semibold text-[#101828]">Status Dokumen Regulasi</h3>
        <p className="mt-0.5 text-xs text-[#667085]">Proporsi siklus hidup dokumen terdaftar</p>
        <div className="flex flex-1 items-center justify-center py-8 text-center text-xs text-[#667085]">
          {stateLabel ?? 'Data belum tersedia.'}
        </div>
      </div>
    );
  }

  const segments: DonutSegment[] = [
    { key: 'active', label: 'Aktif / Terbit', value: stats.activePublishedRegulatory, color: '#059669' },
    { key: 'pending', label: 'Menunggu Validasi', value: stats.awaitingValidationRegulatory, color: '#D97706' },
    { key: 'superseded', label: 'Digantikan', value: stats.supersededRegulatory, color: '#64748B' },
    { key: 'revoked', label: 'Dicabut', value: stats.revokedRegulatory, color: '#DC2626' },
  ];

  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const radius = 56;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;
  const arcs = segments.map((seg) => {
    const fraction = total > 0 ? seg.value / total : 0;
    const dashLength = fraction * circumference;
    const dashOffset = -cumulativeOffset;
    cumulativeOffset += dashLength;
    return { ...seg, fraction, dashLength, dashOffset };
  });

  const activeSegment = segments.find((s) => s.key === hoveredKey) ?? null;

  return (
    <div className="flex h-full flex-col rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-[#101828]">
            Status Dokumen Regulasi
          </h3>
          <p className="mt-0.5 text-xs text-[#667085]">
            Distribusi aktual siklus hidup dokumen
          </p>
        </div>
        <span className="font-mono text-xs text-[#667085] tabular-nums">
          n = {total}
        </span>
      </div>

      {total === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
          <div className="flex h-28 w-28 items-center justify-center rounded-full border-[14px] border-[#E2E8F0]">
            <span className="font-display text-xl font-bold text-[#667085] tabular-nums">0</span>
          </div>
          <p className="mt-4 text-xs text-[#667085]">
            Belum ada dokumen regulasi pada status Aktif, Menunggu Validasi, Digantikan, atau Dicabut.
          </p>
        </div>
      ) : (
        <div className="mt-5 flex flex-1 flex-col items-center gap-6 sm:flex-row sm:items-center">
          <div className="relative h-40 w-40 shrink-0">
            <svg
              viewBox="0 0 150 150"
              className="h-full w-full -rotate-90"
              role="img"
              aria-label={`Diagram donat status dokumen regulasi: ${segments
                .map((s) => `${s.label} ${s.value}`)
                .join(', ')}`}
            >
              <circle
                cx="75"
                cy="75"
                r={radius}
                fill="none"
                stroke="#F1F5F9"
                strokeWidth={strokeWidth}
              />
              {arcs.map(
                (arc) =>
                  arc.value > 0 && (
                    <circle
                      key={arc.key}
                      cx="75"
                      cy="75"
                      r={radius}
                      fill="none"
                      stroke={arc.color}
                      strokeWidth={hoveredKey === arc.key ? strokeWidth + 3 : strokeWidth}
                      strokeDasharray={`${arc.dashLength} ${circumference}`}
                      strokeDashoffset={arc.dashOffset}
                      className="cursor-pointer transition-opacity duration-150"
                      style={{ opacity: hoveredKey && hoveredKey !== arc.key ? 0.45 : 1 }}
                      onMouseEnter={() => setHoveredKey(arc.key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      onFocus={() => setHoveredKey(arc.key)}
                      onBlur={() => setHoveredKey(null)}
                      tabIndex={0}
                      aria-label={`${arc.label}: ${arc.value} dokumen (${Math.round(arc.fraction * 100)}%)`}
                    >
                      <title>
                        {arc.label}: {arc.value} dokumen ({Math.round(arc.fraction * 100)}%)
                      </title>
                    </circle>
                  )
              )}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-display text-2xl font-bold text-[#101828] tabular-nums">
                {activeSegment ? activeSegment.value : total}
              </span>
              <span className="mt-0.5 max-w-[90px] truncate text-[10.5px] font-medium text-[#667085]">
                {activeSegment ? activeSegment.label : 'Total Status'}
              </span>
            </div>
          </div>

          <div className="w-full min-w-0 flex-1">
            <ul className="space-y-2.5 text-xs" aria-label="Legenda status dokumen regulasi">
              {arcs.map((seg) => (
                <li
                  key={seg.key}
                  onMouseEnter={() => setHoveredKey(seg.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  className={`flex items-center justify-between gap-3 rounded-lg px-2 py-1 transition-colors duration-150 ${
                    hoveredKey === seg.key ? 'bg-[#F5F7FA]' : ''
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2 text-[#475467]">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{seg.label}</span>
                  </span>
                  <span className="shrink-0 font-mono text-xs font-semibold text-[#101828] tabular-nums">
                    {seg.value}{' '}
                    <span className="font-normal text-[#667085]">
                      ({Math.round(seg.fraction * 100)}%)
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export function DocumentCategoryBarChart({
  documents,
  stateLabel,
}: {
  documents: RegulatoryDocument[] | null;
  stateLabel?: string;
}) {
  const [hoveredCat, setHoveredCat] = useState<string | null>(null);

  if (!documents) {
    return (
      <div className="flex h-full min-h-[260px] flex-col rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <h3 className="font-display text-sm font-semibold text-[#101828]">
          Distribusi Kategori Dokumen
        </h3>
        <p className="mt-0.5 text-xs text-[#667085]">
          Jumlah dokumen berdasarkan klasifikasi regulasi aktual
        </p>
        <div className="flex flex-1 items-center justify-center py-8 text-center text-xs text-[#667085]">
          {stateLabel ?? 'Data belum tersedia.'}
        </div>
      </div>
    );
  }

  const counts = new Map<string, number>();
  for (const doc of documents) {
    counts.set(doc.regulatoryCategory, (counts.get(doc.regulatoryCategory) ?? 0) + 1);
  }

  const rows = Array.from(counts.entries())
    .map(([category, count]) => ({
      category,
      label: regulatoryCategoryLabel(category),
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const maxCount = rows.reduce((m, r) => Math.max(m, r.count), 0);

  return (
    <div className="flex h-full flex-col rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-[#101828]">
            Distribusi Kategori Dokumen
          </h3>
          <p className="mt-0.5 text-xs text-[#667085]">
            Klasifikasi aktual regulasi terdaftar (tanpa hitung ganda)
          </p>
        </div>
        <span className="font-mono text-xs text-[#667085] tabular-nums">
          n = {documents.length}
        </span>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-1 items-center justify-center py-10 text-center text-xs text-[#667085]">
          Belum ada dokumen regulasi terdaftar untuk diklasifikasikan.
        </div>
      ) : (
        <div className="mt-5 space-y-3.5" role="list" aria-label="Distribusi kategori dokumen regulasi">
          {rows.map((row, idx) => {
            const pct = maxCount > 0 ? Math.max(4, Math.round((row.count / maxCount) * 100)) : 0;
            const color = BAR_COLORS[idx % BAR_COLORS.length];
            const isHovered = hoveredCat === row.category;
            return (
              <div
                key={row.category}
                role="listitem"
                onMouseEnter={() => setHoveredCat(row.category)}
                onMouseLeave={() => setHoveredCat(null)}
                className="space-y-1.5"
              >
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="truncate font-medium text-[#475467]">{row.label}</span>
                  <span className="shrink-0 font-mono font-semibold text-[#101828] tabular-nums">
                    {row.count}
                  </span>
                </div>
                <svg
                  viewBox="0 0 100 6"
                  preserveAspectRatio="none"
                  className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]"
                  aria-hidden="true"
                >
                  <rect
                    x="0"
                    y="0"
                    width={pct}
                    height="6"
                    rx="3"
                    fill={color}
                    style={{ opacity: hoveredCat && !isHovered ? 0.45 : 1 }}
                  >
                    <title>
                      {row.label}: {row.count} dokumen
                    </title>
                  </rect>
                </svg>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
