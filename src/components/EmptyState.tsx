import React from 'react';

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center">
      <h3 className="font-display text-sm font-semibold text-[#101828]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-[#475467]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
