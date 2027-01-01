import { Check } from 'lucide-react';
import { ALL_PERMISSIONS, ROLE_LIST } from '../../shared/rbac.ts';

export function RbacMatrixSection() {
  return (
    <section>
      <div className="mb-3">
        <h3 className="font-display text-base font-semibold text-slate-900">
          Matriks RBAC Terpusat ({ROLE_LIST.length} Peran × {ALL_PERMISSIONS.length} Izin)
        </h3>
        <p className="mt-0.5 text-xs text-slate-600">
          Rancangan awal matriks peran dan izin akses ARFF SAGE. Penetapan kewenangan resmi
          menunggu persetujuan organisasi.
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 font-medium text-slate-700">
            <tr>
              <th className="sticky left-0 z-10 min-w-[190px] bg-slate-50 px-3 py-2.5">
                Izin Akses
              </th>
              {ROLE_LIST.map((role) => (
                <th key={role.code} className="px-2.5 py-2.5 text-center whitespace-nowrap">
                  {role.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ALL_PERMISSIONS.map((perm) => (
              <tr key={perm.code} className="hover:bg-slate-50/70">
                <td className="sticky left-0 bg-white px-3 py-2">
                  <p className="font-mono text-[11px] font-medium text-slate-900">{perm.code}</p>
                  <p className="text-[11px] text-slate-500">{perm.label}</p>
                </td>
                {ROLE_LIST.map((role) => {
                  const granted = role.permissions.includes(perm.code);
                  return (
                    <td key={role.code} className="px-2.5 py-2 text-center">
                      {granted ? (
                        <Check
                          className="mx-auto h-4 w-4 text-emerald-700"
                          aria-label={`${role.name} memiliki ${perm.code}`}
                        />
                      ) : (
                        <span className="text-slate-300" aria-hidden="true">
                          —
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
