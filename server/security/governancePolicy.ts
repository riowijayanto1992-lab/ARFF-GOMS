import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { RoleCode } from '../../shared/types.ts';
import { AppError } from './sanitize.ts';

/**
 * Dedicated Regulatory & SOP governance authorization policy (CR-STAB-001 Increment 02).
 *
 * Resolves residual SEC-BYPASS-05 by decoupling high-risk governance actions
 * (approve, publish, status-changing relationships, comparison review approval)
 * from the proxy `documents.delete` permission WITHOUT modifying frozen
 * `shared/rbac.ts` (preserving ALL_PERMISSIONS.length === 18) and with
 * ZERO privilege expansion (exact same role set previously eligible via
 * `documents.delete`: `system_administrator` and `department_head`).
 */
export type GovernanceAction =
  | 'regulatory.approve_publish'
  | 'regulatory.relationship_status_change'
  | 'comparison.approve'
  | 'sop.approve'
  | 'sop.publish';

export const GOVERNANCE_ACTION_ROLES: Readonly<Record<GovernanceAction, readonly RoleCode[]>> = {
  'regulatory.approve_publish': ['system_administrator', 'department_head'],
  'regulatory.relationship_status_change': ['system_administrator', 'department_head'],
  'comparison.approve': ['system_administrator', 'department_head'],
  'sop.approve': ['system_administrator', 'department_head'],
  'sop.publish': ['system_administrator', 'department_head'],
};

export const GOVERNANCE_ACTION_LABELS: Readonly<Record<GovernanceAction, string>> = {
  'regulatory.approve_publish': 'Persetujuan/Publikasi/Perubahan Status Regulasi',
  'regulatory.relationship_status_change': 'Relasi Menggantikan/Mencabut Regulasi',
  'comparison.approve': 'Validasi/Penolakan Analisis Perbandingan Regulasi',
  'sop.approve': 'Persetujuan/Penolakan SOP',
  'sop.publish': 'Publikasi SOP',
};

export function isAuthorizedForGovernanceAction(
  role: RoleCode | string | undefined | null,
  action: GovernanceAction
): boolean {
  if (!role || typeof role !== 'string') return false;
  const allowedRoles = GOVERNANCE_ACTION_ROLES[action];
  return (allowedRoles as readonly string[]).includes(role);
}

/**
 * Fail-closed Express middleware enforcing dedicated governance authorization.
 * Intentionally evaluates `req.principal.role` against `GOVERNANCE_ACTION_ROLES`
 * and NEVER accepts `documents.delete` as a proxy permission.
 */
export function requireGovernanceAction(action: GovernanceAction): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const principal = req.principal;
    if (!principal) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Sesi autentikasi diperlukan.'));
      return;
    }

    if (!isAuthorizedForGovernanceAction(principal.role, action)) {
      next(
        new AppError(
          403,
          'FORBIDDEN',
          `Akses ditolak: peran Anda tidak memiliki kewenangan tata kelola untuk ${GOVERNANCE_ACTION_LABELS[action]}.`
        )
      );
      return;
    }

    next();
  };
}
