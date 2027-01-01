import React, { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Download,
  GitBranch,
  Lock,
  Plus,
  Radio,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  AEP_INJECT_CHANNEL_LABELS,
  type AepInjectChannel,
} from '../../../shared/aepScenarioGenerator.ts';
import {
  AEP_AVAILABILITY_LABELS,
  AEP_COORD_DATA_HONESTY_NOTICE,
  AEP_COORD_DISCLAIMER,
  AEP_COORD_SCHEMA_VERSION,
  AEP_COORD_STATUS_LABELS,
  AEP_GAP_CATEGORY_LABELS,
  AEP_PARTICIPATION_ROLE_LABELS,
  AEP_RACI_LABELS,
  AEP_SYNTHETIC_BANNER,
  buildSyntheticSeedCoordPayload,
  canTransitionCoordStatus,
  hasAepCoordCapability,
  identifyCoordinationGaps,
  isRestrictedCoordConfidentiality,
  type AepAgencyParticipationRole,
  type AepCoordCommandNode,
  type AepCoordLogEntry,
  type AepCoordPlanRecord,
  type AepRaciCode,
  type AepResourceAvailabilityStatus,
} from '../../../shared/aepCoordination.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import { getRoleName, getRolePermissions } from '../../../shared/rbac.ts';
import type { RoleCode } from '../../../shared/types.ts';

interface SimulatedActor {
  readonly uid: string;
  readonly displayName: string;
  readonly role: RoleCode;
}

const SIMULATED_ACTORS: readonly SimulatedActor[] = [
  { uid: 'sim_ctrl_01', displayName: 'Pengendali Latihan (Simulasi)', role: 'exercise_controller' },
  { uid: 'sim_ops_01', displayName: 'Petugas Operasional (Koordinasi)', role: 'operational_officer' },
  { uid: 'sim_safety_01', displayName: 'Safety & Risk Officer', role: 'safety_risk_officer' },
  { uid: 'sim_head_01', displayName: 'Kepala Departemen', role: 'department_head' },
  { uid: 'sim_eval_01', displayName: 'Evaluator', role: 'evaluator' },
  { uid: 'sim_auditor_01', displayName: 'Auditor', role: 'auditor' },
];

type PreviewTab = 'resources' | 'command' | 'raci' | 'comms' | 'gaps' | 'governance';

interface PreviewAuditEntry {
  readonly id: string;
  readonly at: string;
  readonly actor: string;
  readonly role: string;
  readonly action: string;
  readonly result: 'SUCCESS' | 'DENIED';
  readonly detail: string;
}

const CHANNELS: readonly AepInjectChannel[] = [
  'radio_simulasi',
  'telepon_simulasi',
  'verbal_ttx',
  'tertulis_simulasi',
];

function shortId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function csvSafeCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmedStart = raw.replace(/^[\t\r\n ]+/, '');
  const needsPrefix = /^[=+\-@\t\r]/.test(raw) || /^[=+\-@]/.test(trimmedStart);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildInitialPlan(): AepCoordPlanRecord {
  const now = nowIso();
  const payload = buildSyntheticSeedCoordPayload();
  return {
    planId: 'aep_crd_seed_01',
    planCode: payload.planCode,
    schemaVersion: AEP_COORD_SCHEMA_VERSION,
    version: 1,
    previousVersionId: null,
    airportCode: 'CGK',
    confidentialityLevel: 'L2_INTERNAL',
    requiresExecutiveApproval: false,
    dataOrigin: 'SYNTHETIC',
    isOfficialCgkData: false,
    liveDispatchConnected: false,
    realMobilizationEnabled: false,
    externalCommsConnected: false,
    officialCgkCapacityClaimed: false,
    syntheticBanner: AEP_SYNTHETIC_BANNER,
    disclaimer: AEP_COORD_DISCLAIMER,
    dataHonestyNotice: AEP_COORD_DATA_HONESTY_NOTICE,
    status: 'draft',
    payload,
    coordinationLog: [
      {
        logId: 'crd_log_seed_01',
        eventId: 'EVT-01',
        sourceTtxCoordId: 'ttx_crd_seed_01',
        fromAgencyCode: 'SYNTH-AG-ATS',
        toAgencyCode: 'SYNTH-AG-ARFF',
        channel: 'radio_simulasi',
        messageSummary: 'Konfirmasi penerimaan notifikasi latihan meja diskusi (impor dari TTX simulasi).',
        coordinationStatus: 'acknowledged',
        recordedByUid: 'sim_ops_01',
        recordedByName: 'Petugas Operasional (Koordinasi)',
        acknowledgedByUid: 'sim_ctrl_01',
        acknowledgedByName: 'Pengendali Latihan (Simulasi)',
        acknowledgedAt: now,
        recordedAt: now,
        isSimulatedChannel: true,
      },
    ],
    detectedGaps: identifyCoordinationGaps(payload),
    snapshotSha256: 'preview-synthetic-coord-digest',
    createdByUid: 'sim_ctrl_01',
    createdByName: 'Pengendali Latihan (Simulasi)',
    submittedByUid: null,
    submittedAt: null,
    reviewedByUid: null,
    reviewedByName: null,
    reviewedAt: null,
    reviewComment: '',
    archivedByUid: null,
    archivedAt: null,
    archiveReason: '',
    createdAt: now,
    updatedAt: now,
  };
}

export function AepCoordinationPreview() {
  const [plan, setPlan] = useState<AepCoordPlanRecord>(() => buildInitialPlan());
  const [actorUid, setActorUid] = useState<string>(SIMULATED_ACTORS[0].uid);
  const [activeTab, setActiveTab] = useState<PreviewTab>('resources');
  const [bannerMsg, setBannerMsg] = useState<{ kind: 'info' | 'ok' | 'err'; text: string } | null>(null);

  // Command node form
  const [nodeTitle, setNodeTitle] = useState('');
  const [nodeAgency, setNodeAgency] = useState('SYNTH-AG-ARFF');
  const [nodeParent, setNodeParent] = useState('cmd_dir');

  // Comm log form
  const [logFrom, setLogFrom] = useState('SYNTH-AG-ARFF');
  const [logTo, setLogTo] = useState('SYNTH-AG-MEDICAL');
  const [logChannel, setLogChannel] = useState<AepInjectChannel>('verbal_ttx');
  const [logMessage, setLogMessage] = useState('');

  // Governance form
  const [reviewComment, setReviewComment] = useState('');
  const [archiveReason, setArchiveReason] = useState('');

  const [auditLog, setAuditLog] = useState<PreviewAuditEntry[]>([
    {
      id: 'aud_crd_init',
      at: nowIso(),
      actor: 'Pengendali Latihan (Simulasi)',
      role: 'exercise_controller',
      action: 'aep.coord.created',
      result: 'SUCCESS',
      detail: 'Rencana COORD-SYNTH-TTX-01 diinisialisasi dengan seed sintetis.',
    },
  ]);

  const actor = useMemo(
    () => SIMULATED_ACTORS.find((a) => a.uid === actorUid) ?? SIMULATED_ACTORS[0],
    [actorUid]
  );

  const principal = useMemo(
    () => ({ role: actor.role, permissions: getRolePermissions(actor.role) }),
    [actor.role]
  );

  const canEdit = hasAepCoordCapability(principal, 'aep.coord.edit');
  const canLog = hasAepCoordCapability(principal, 'aep.coord.log');
  const canSubmit = hasAepCoordCapability(principal, 'aep.coord.submit');
  const canApprove = hasAepCoordCapability(principal, 'aep.coord.approve');
  const canApproveExec = hasAepCoordCapability(principal, 'aep.coord.approve_executive');
  const canArchive = hasAepCoordCapability(principal, 'aep.coord.archive');
  const canExport = hasAepCoordCapability(principal, 'aep.coord.export');
  const canReadRestricted = hasAepCoordCapability(principal, 'aep.coord.restricted_read');

  const isRestrictedBlocked =
    isRestrictedCoordConfidentiality(plan.confidentialityLevel) && !canReadRestricted;

  const liveGaps = useMemo(() => identifyCoordinationGaps(plan.payload), [plan.payload]);
  const blockingGapCount = liveGaps.filter((g) => g.severity === 'blocking').length;
  const warningGapCount = liveGaps.filter((g) => g.severity === 'warning').length;

  const raciActivities = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of plan.payload.raciMatrix) {
      map.set(r.activityCode, r.activityTitle);
    }
    return [...map.entries()];
  }, [plan.payload.raciMatrix]);

  const orderedCommandRows = useMemo(() => {
    const nodes = plan.payload.commandNodes;
    const byParent = new Map<string | null, AepCoordCommandNode[]>();
    for (const n of nodes) {
      const parentKey = n.reportsToNodeId && nodes.some((x) => x.nodeId === n.reportsToNodeId) ? n.reportsToNodeId : null;
      const arr = byParent.get(parentKey) ?? [];
      arr.push(n);
      byParent.set(parentKey, arr);
    }
    const result: Array<{ node: AepCoordCommandNode; depth: number }> = [];
    const seen = new Set<string>();
    const walk = (parentId: string | null, depth: number) => {
      for (const n of byParent.get(parentId) ?? []) {
        if (seen.has(n.nodeId)) continue;
        seen.add(n.nodeId);
        result.push({ node: n, depth });
        walk(n.nodeId, depth + 1);
      }
    };
    walk(null, 0);
    for (const n of nodes) {
      if (!seen.has(n.nodeId)) result.push({ node: n, depth: 0 });
    }
    return result;
  }, [plan.payload.commandNodes]);

  function addAudit(action: string, result: 'SUCCESS' | 'DENIED', detail: string) {
    setAuditLog((prev) => [
      {
        id: shortId('aud'),
        at: nowIso(),
        actor: actor.displayName,
        role: actor.role,
        action,
        result,
        detail,
      },
      ...prev,
    ]);
  }

  function deny(action: string, msg: string) {
    addAudit(action, 'DENIED', msg);
    setBannerMsg({ kind: 'err', text: msg });
  }

  function handleAvailabilityChange(resId: string, nextStatus: AepResourceAvailabilityStatus) {
    if (!canEdit) return deny('aep.coord.updated', 'Peran ini tidak memiliki izin aep.coord.edit.');
    if (plan.status !== 'draft') return deny('aep.coord.updated', 'Hanya draf yang dapat diubah.');
    setPlan((cur) => {
      const nextPayload = {
        ...cur.payload,
        resourceAssignments: cur.payload.resourceAssignments.map((r) =>
          r.resourceAssignId === resId ? { ...r, availabilityStatus: nextStatus } : r
        ),
      };
      return {
        ...cur,
        payload: nextPayload,
        detectedGaps: identifyCoordinationGaps(nextPayload),
        updatedAt: nowIso(),
      };
    });
    addAudit('aep.coord.resource_availability', 'SUCCESS', `Status simulasi ${resId} → ${nextStatus}`);
    setBannerMsg({ kind: 'ok', text: `Ketersediaan simulasi diperbarui (${AEP_AVAILABILITY_LABELS[nextStatus]}).` });
  }

  function handleCycleRaci(activityCode: string, activityTitle: string, agencyCode: string, nextCode: AepRaciCode | '') {
    if (!canEdit) return deny('aep.coord.raci', 'Peran ini tidak memiliki izin aep.coord.edit.');
    if (plan.status !== 'draft') return deny('aep.coord.raci', 'Hanya draf yang dapat diubah.');
    setPlan((cur) => {
      const filtered = cur.payload.raciMatrix.filter(
        (r) => !(r.activityCode === activityCode && r.agencyCode === agencyCode)
      );
      const nextMatrix = nextCode
        ? [
            ...filtered,
            {
              entryId: shortId('raci'),
              activityCode,
              activityTitle,
              agencyCode,
              raciCode: nextCode,
              note: 'Diperbarui pada pratinjau sintetis.',
            },
          ]
        : filtered;
      const nextPayload = { ...cur.payload, raciMatrix: nextMatrix };
      return {
        ...cur,
        payload: nextPayload,
        detectedGaps: identifyCoordinationGaps(nextPayload),
        updatedAt: nowIso(),
      };
    });
    addAudit('aep.coord.raci_updated', 'SUCCESS', `RACI ${activityCode} / ${agencyCode} → ${nextCode || 'KOSONG'}`);
    setBannerMsg({ kind: 'info', text: 'Matriks RACI diperbarui & gap dihitung ulang.' });
  }

  function handleAddCommandNode(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return deny('aep.coord.cmd', 'Peran ini tidak memiliki izin aep.coord.edit.');
    if (plan.status !== 'draft') return deny('aep.coord.cmd', 'Hanya draf yang dapat diubah.');
    if (nodeTitle.trim().length < 3) {
      setBannerMsg({ kind: 'err', text: 'Nama posisi minimal 3 karakter.' });
      return;
    }
    const newNode: AepCoordCommandNode = {
      nodeId: shortId('cmd'),
      positionTitle: nodeTitle.trim(),
      agencyCode: nodeAgency,
      roleCode: 'SYNTH-ROLE-PLAYER',
      reportsToNodeId: nodeParent || null,
      authorityScopeNote: 'Posisi latihan sintetis (bukan komando insiden nyata).',
      isExerciseOnly: true,
    };
    setPlan((cur) => {
      const nextPayload = { ...cur.payload, commandNodes: [...cur.payload.commandNodes, newNode] };
      return {
        ...cur,
        payload: nextPayload,
        detectedGaps: identifyCoordinationGaps(nextPayload),
        updatedAt: nowIso(),
      };
    });
    setNodeTitle('');
    addAudit('aep.coord.command_node_added', 'SUCCESS', `Posisi komando simulasi ditambah: ${newNode.positionTitle}`);
    setBannerMsg({ kind: 'ok', text: `Posisi "${newNode.positionTitle}" ditambahkan ke struktur komando latihan.` });
  }

  function handleAddLog(e: React.FormEvent) {
    e.preventDefault();
    if (!canLog) return deny('aep.coord.log_added', 'Peran ini tidak memiliki izin aep.coord.log.');
    if (plan.status === 'archived') return deny('aep.coord.log_added', 'Rencana sudah diarsipkan.');
    if (logMessage.trim().length < 3) {
      setBannerMsg({ kind: 'err', text: 'Ringkasan pesan minimal 3 karakter.' });
      return;
    }
    const entry: AepCoordLogEntry = {
      logId: shortId('crd_log'),
      eventId: null,
      sourceTtxCoordId: null,
      fromAgencyCode: logFrom,
      toAgencyCode: logTo,
      channel: logChannel,
      messageSummary: logMessage.trim(),
      coordinationStatus: 'sent',
      recordedByUid: actor.uid,
      recordedByName: actor.displayName,
      acknowledgedByUid: null,
      acknowledgedByName: null,
      acknowledgedAt: null,
      recordedAt: nowIso(),
      isSimulatedChannel: true,
    };
    setPlan((cur) => ({
      ...cur,
      coordinationLog: [...cur.coordinationLog, entry],
      updatedAt: entry.recordedAt,
    }));
    setLogMessage('');
    addAudit('aep.coord.log_added', 'SUCCESS', `${entry.fromAgencyCode}→${entry.toAgencyCode}`);
    setBannerMsg({ kind: 'ok', text: 'Log koordinasi antarinstansi (simulasi) dicatat.' });
  }

  function handleAckLog(logId: string) {
    if (!canLog) return deny('aep.coord.log_ack', 'Peran ini tidak memiliki izin aep.coord.log.');
    const now = nowIso();
    setPlan((cur) => ({
      ...cur,
      coordinationLog: cur.coordinationLog.map((l) =>
        l.logId === logId
          ? {
              ...l,
              coordinationStatus: 'acknowledged',
              acknowledgedByUid: actor.uid,
              acknowledgedByName: actor.displayName,
              acknowledgedAt: now,
            }
          : l
      ),
      updatedAt: now,
    }));
    addAudit('aep.coord.log_ack', 'SUCCESS', `ACK log ${logId}`);
    setBannerMsg({ kind: 'ok', text: 'Koordinasi simulasi dikonfirmasi.' });
  }

  function handleSubmit() {
    if (!canSubmit) return deny('aep.coord.submit', 'Peran ini tidak memiliki izin aep.coord.submit.');
    if (!canTransitionCoordStatus(plan.status, 'in_review')) return;
    if (blockingGapCount > 0) {
      return deny(
        'aep.coord.submit',
        `Tidak dapat diajukan: terdapat ${blockingGapCount} kesenjangan pemblokir. Selesaikan di tab Gap Sumber Daya.`
      );
    }
    const iso = nowIso();
    setPlan((cur) => ({ ...cur, status: 'in_review', submittedByUid: actor.uid, submittedAt: iso, updatedAt: iso }));
    addAudit('aep.coord.submit', 'SUCCESS', `Rencana ${plan.planCode} diajukan.`);
    setBannerMsg({ kind: 'ok', text: 'Rencana diajukan untuk tinjauan dan persetujuan manusia.' });
  }

  function handleReview(decision: 'approved' | 'rejected') {
    if (!canApprove) return deny(`aep.coord.${decision}`, 'Peran ini tidak memiliki izin aep.coord.approve.');
    if (plan.requiresExecutiveApproval && !canApproveExec) {
      return deny(`aep.coord.${decision}`, 'Klasifikasi L3/L4 wajib persetujuan eksekutif (Kepala Departemen).');
    }
    if (plan.createdByUid === actor.uid || plan.submittedByUid === actor.uid) {
      return deny('aep.coord.sod_violation', 'Pemisahan tugas (SoD): pembuat/pengaju tidak dapat meninjau rencananya sendiri.');
    }
    if (reviewComment.trim().length < 3) {
      setBannerMsg({ kind: 'err', text: 'Catatan tinjauan minimal 3 karakter.' });
      return;
    }
    const iso = nowIso();
    setPlan((cur) => ({
      ...cur,
      status: decision,
      reviewedByUid: actor.uid,
      reviewedByName: actor.displayName,
      reviewedAt: iso,
      reviewComment: reviewComment.trim(),
      updatedAt: iso,
    }));
    setReviewComment('');
    addAudit(decision === 'approved' ? 'aep.coord.approve' : 'aep.coord.reject', 'SUCCESS', `${plan.planCode} → ${decision}`);
    setBannerMsg({ kind: 'ok', text: decision === 'approved' ? 'Rencana disetujui dan terkunci.' : 'Rencana ditolak untuk diperbaiki.' });
  }

  function handleReopen() {
    if (!canEdit) return deny('aep.coord.reopened', 'Peran ini tidak memiliki izin aep.coord.edit.');
    if (!canTransitionCoordStatus(plan.status, 'draft')) return;
    setPlan((cur) => ({ ...cur, status: 'draft', updatedAt: nowIso() }));
    addAudit('aep.coord.reopened', 'SUCCESS', `${plan.planCode} dibuka kembali ke draf.`);
    setBannerMsg({ kind: 'info', text: 'Rencana dibuka kembali sebagai draf.' });
  }

  function handleArchive() {
    if (!canArchive) return deny('aep.coord.archive', 'Hanya Kepala Departemen/Admin yang dapat mengarsipkan.');
    if (archiveReason.trim().length < 3) {
      setBannerMsg({ kind: 'err', text: 'Alasan pengarsipan minimal 3 karakter.' });
      return;
    }
    const iso = nowIso();
    setPlan((cur) => ({ ...cur, status: 'archived', archivedByUid: actor.uid, archivedAt: iso, archiveReason: archiveReason.trim(), updatedAt: iso }));
    setArchiveReason('');
    addAudit('aep.coord.archive', 'SUCCESS', `${plan.planCode} diarsipkan.`);
    setBannerMsg({ kind: 'ok', text: 'Rencana diarsipkan (immutable).' });
  }

  function handleChangeConf(level: ConfidentialityLevel) {
    if (!canEdit) return deny('aep.coord.conf', 'Hanya pengendali/editor yang dapat mengubah klasifikasi demo.');
    const execGate = level === 'L3_RESTRICTED' || level === 'L4_CONFIDENTIAL';
    setPlan((cur) => ({ ...cur, confidentialityLevel: level, requiresExecutiveApproval: execGate, updatedAt: nowIso() }));
    setBannerMsg({ kind: 'info', text: `Klasifikasi demo diubah ke ${level}.` });
  }

  function handleExportCsv() {
    if (!canExport || isRestrictedBlocked) {
      return deny('aep.coord.export_csv', 'Ekspor CSV ditolak untuk peran/klasifikasi saat ini.');
    }
    const header = ['planCode', 'section', 'refId', 'primaryCode', 'secondaryCode', 'statusOrRole', 'detail', 'disclaimer'];
    const lines = [header.map(csvSafeCell).join(',')];
    for (const c of plan.payload.commMatrix) {
      lines.push([plan.planCode, 'COMM_MATRIX', c.rowId, c.fromAgencyCode, c.toAgencyCode, `${c.primaryChannel}/${c.backupChannel}`, c.cadenceNote, AEP_COORD_DISCLAIMER].map(csvSafeCell).join(','));
    }
    for (const g of liveGaps) {
      lines.push([plan.planCode, 'RESOURCE_GAP', g.gapId, g.category, g.refId, g.severity, g.title, AEP_COORD_DISCLAIMER].map(csvSafeCell).join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `coord-matrix-${plan.planCode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addAudit('aep.coord.export_csv', 'SUCCESS', `Ekspor CSV aman (${lines.length - 1} baris).`);
    setBannerMsg({ kind: 'ok', text: `Ekspor CSV aman selesai (${lines.length - 1} baris).` });
  }

  function handleReset() {
    setPlan(buildInitialPlan());
    setBannerMsg({ kind: 'info', text: 'State pratinjau direset ke seed sintetis awal.' });
    setAuditLog([{ id: shortId('aud'), at: nowIso(), actor: actor.displayName, role: actor.role, action: 'aep.coord.preview_reset', result: 'SUCCESS', detail: 'Pratinjau direset.' }]);
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#101828]" style={{ fontFamily: '"Public Sans", system-ui, sans-serif' }}>
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-6 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#0B2A4A] text-white">
              <GitBranch className="h-4 w-4" />
            </div>
            <h1 className="truncate text-[16px] font-bold tracking-tight text-[#0B2A4A] whitespace-nowrap" style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
              ARFF CORE — Resource &amp; Agency Coordination
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Peran Demo"
              value={actorUid}
              onChange={(e) => setActorUid(e.target.value)}
              className="h-8 rounded border border-[#CBD5E1] bg-white px-2 text-[12px] text-[#101828]"
            >
              {SIMULATED_ACTORS.map((a) => (
                <option key={a.uid} value={a.uid}>
                  {a.displayName} ({getRoleName(a.role)})
                </option>
              ))}
            </select>
            <select
              aria-label="Klasifikasi"
              value={plan.confidentialityLevel}
              onChange={(e) => handleChangeConf(e.target.value as ConfidentialityLevel)}
              className="h-8 rounded border border-[#CBD5E1] bg-white px-2 text-[12px] text-[#101828]"
            >
              <option value="L2_INTERNAL">L2_INTERNAL</option>
              <option value="L3_RESTRICTED">L3_RESTRICTED</option>
              <option value="L4_CONFIDENTIAL">L4_CONFIDENTIAL</option>
            </select>
            <button type="button" onClick={handleExportCsv} className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded border border-[#CBD5E1] bg-white px-3 text-[12px] font-medium text-[#0B2A4A] hover:bg-[#F8FAFC]">
              <Download className="h-3.5 w-3.5" /> Ekspor CSV
            </button>
            <button type="button" onClick={handleReset} className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded border border-[#CBD5E1] bg-white px-3 text-[12px] font-medium text-[#475569] hover:bg-[#F8FAFC]">
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo
            </button>
          </div>
        </div>
      </header>

      {/* Mandatory Synthetic & Data Honesty Bar */}
      <div className="border-b border-[#CBD5E1] bg-[#0B2A4A] text-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-6 py-2 text-[12px]">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#FCD34D]" />
            <span>{AEP_COORD_DISCLAIMER}</span>
          </div>
          <span className="text-[#CBD5E1]">{AEP_COORD_DATA_HONESTY_NOTICE}</span>
        </div>
      </div>

      <main className="mx-auto max-w-[1400px] space-y-5 px-6 py-5">
        {bannerMsg && (
          <div
            className={`flex items-center justify-between rounded border px-4 py-2.5 text-[13px] ${
              bannerMsg.kind === 'err'
                ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                : bannerMsg.kind === 'ok'
                  ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]'
                  : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF]'
            }`}
          >
            <span>{bannerMsg.text}</span>
            <button type="button" onClick={() => setBannerMsg(null)} className="ml-3 opacity-70 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Plan Overview Header */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#64748B]">
            <span className="font-mono font-semibold text-[#0B2A4A]">{plan.planCode}</span>
            <span>·</span>
            <span>v{plan.version}</span>
            <span>·</span>
            <span>Skenario: {plan.payload.sourceScenarioCode ?? '-'}</span>
            <span>·</span>
            <span>MSEL: {plan.payload.sourceMselCode ?? '-'}</span>
            <span>·</span>
            <span>Klasifikasi: {plan.confidentialityLevel}</span>
            <span>·</span>
            <span className="font-semibold text-[#1565C0]">{AEP_COORD_STATUS_LABELS[plan.status]}</span>
          </div>
          <h2 className="mt-1 text-[20px] font-bold text-[#101828]" style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
            {plan.payload.title}
          </h2>
          <p className="mt-1 max-w-3xl text-[13px] text-[#475569]">{plan.payload.summary}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[#E2E8F0] pt-3 text-[12px] text-[#475569]" style={{ fontVariantNumeric: 'tabular-nums' }}>
            <span>Instansi: {plan.payload.agencyAssignments.length}</span>
            <span>Sumber Daya (Simulasi): {plan.payload.resourceAssignments.length}</span>
            <span>Node Komando: {plan.payload.commandNodes.length}</span>
            <span>Gap Blocking: <strong className={blockingGapCount > 0 ? 'text-[#991B1B]' : 'text-[#166534]'}>{blockingGapCount}</strong></span>
            <span>Gap Warning: {warningGapCount}</span>
            <span>Mobilisasi Nyata: Nonaktif</span>
            <span>Klaim Kapasitas CGK: Tidak Ada</span>
          </div>
        </section>

        {isRestrictedBlocked ? (
          <section className="rounded-lg border border-[#FCA5A5] bg-white p-10 text-center">
            <Lock className="mx-auto mb-3 h-8 w-8 text-[#991B1B]" />
            <h3 className="text-[18px] font-bold text-[#991B1B]">Akses Dibatasi ({plan.confidentialityLevel})</h3>
            <p className="mx-auto mt-1 max-w-md text-[13px] text-[#475569]">
              Peran <strong>{getRoleName(actor.role)}</strong> tidak memiliki izin{' '}
              <span className="font-mono">aep.coord.restricted_read</span>.
            </p>
          </section>
        ) : (
          <>
            <nav className="flex flex-wrap gap-1 border-b border-[#E2E8F0]">
              {(
                [
                  ['resources', 'Instansi & Sumber Daya'],
                  ['command', 'Struktur Komando'],
                  ['raci', 'Matriks RACI'],
                  ['comms', 'Komunikasi & Log'],
                  ['gaps', `Gap Sumber Daya (${liveGaps.length})`],
                  ['governance', 'Persetujuan & Audit'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-[13px] font-semibold transition-colors ${
                    activeTab === id ? 'border-[#1565C0] text-[#0B2A4A]' : 'border-transparent text-[#64748B] hover:text-[#101828]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>

            {activeTab === 'resources' && (
              <div className="space-y-5">
                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">Penugasan Instansi</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] border-collapse text-left text-[12px]">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                          <th className="px-3 py-2 font-semibold">Kode</th>
                          <th className="px-3 py-2 font-semibold">Instansi</th>
                          <th className="px-3 py-2 font-semibold">Peran</th>
                          <th className="px-3 py-2 font-semibold">Lead Role</th>
                          <th className="px-3 py-2 font-semibold">Tanggung Jawab (Simulasi)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {plan.payload.agencyAssignments.map((ag) => (
                          <tr key={ag.assignmentId}>
                            <td className="px-3 py-2.5 font-mono font-semibold text-[#0B2A4A]">{ag.agencyCode}</td>
                            <td className="px-3 py-2.5 font-medium text-[#101828]">{ag.agencyLabel}</td>
                            <td className="px-3 py-2.5 text-[#475569]">{AEP_PARTICIPATION_ROLE_LABELS[ag.participationRole as AepAgencyParticipationRole]}</td>
                            <td className="px-3 py-2.5 font-mono text-[#64748B]">{ag.leadRoleCode}</td>
                            <td className="px-3 py-2.5 text-[#475569]">{ag.responsibilitySummary}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
                  <h3 className="text-[15px] font-bold text-[#0B2A4A]">Simulasi Ketersediaan Sumber Daya</h3>
                  <p className="mb-3 text-[12px] text-[#64748B]">
                    Ubah status simulasi untuk melihat dampaknya pada tab Gap Sumber Daya (bukan jumlah armada/kapasitas nyata).
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] border-collapse text-left text-[12px]">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                          <th className="px-3 py-2 font-semibold">Kode</th>
                          <th className="px-3 py-2 font-semibold">Sumber Daya</th>
                          <th className="px-3 py-2 font-semibold">Instansi</th>
                          <th className="px-3 py-2 font-semibold">Kebutuhan / Catatan</th>
                          <th className="px-3 py-2 font-semibold">Status Simulasi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {plan.payload.resourceAssignments.map((r) => (
                          <tr key={r.resourceAssignId}>
                            <td className="px-3 py-2.5 font-mono font-semibold text-[#0B2A4A]">{r.resourceCode}</td>
                            <td className="px-3 py-2.5 font-medium text-[#101828]">{r.resourceLabel}</td>
                            <td className="px-3 py-2.5 font-mono text-[#64748B]">{r.agencyCode}</td>
                            <td className="px-3 py-2.5 text-[#475569]">{r.requirementLabel} · {r.simulatedAllocationNote}</td>
                            <td className="px-3 py-2.5">
                              <select
                                value={r.availabilityStatus}
                                onChange={(e) => handleAvailabilityChange(r.resourceAssignId, e.target.value as AepResourceAvailabilityStatus)}
                                className="h-8 rounded border border-[#CBD5E1] bg-white px-2 text-[12px]"
                              >
                                {(Object.keys(AEP_AVAILABILITY_LABELS) as AepResourceAvailabilityStatus[]).map((k) => (
                                  <option key={k} value={k}>
                                    {AEP_AVAILABILITY_LABELS[k]}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'command' && (
              <div className="grid gap-5 lg:grid-cols-12">
                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">Exercise Command Structure (Khusus Latihan)</h3>
                  <div className="divide-y divide-[#E2E8F0]">
                    {orderedCommandRows.map(({ node, depth }) => (
                      <div key={node.nodeId} className="py-3" style={{ paddingLeft: `${depth * 24}px` }}>
                        <div className="flex flex-wrap items-center gap-x-2 text-[13px]">
                          <span className="font-semibold text-[#0B2A4A]">{depth > 0 ? '↳ ' : ''}{node.positionTitle}</span>
                          <span className="font-mono text-[11px] text-[#64748B]">{node.agencyCode}</span>
                          <span className="text-[11px] text-[#64748B]">· {node.roleCode}</span>
                        </div>
                        <p className="mt-0.5 text-[12px] text-[#475569]">{node.authorityScopeNote}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">Tambah Posisi Latihan</h3>
                  <form onSubmit={handleAddCommandNode} className="space-y-3">
                    <input value={nodeTitle} onChange={(e) => setNodeTitle(e.target.value)} placeholder="Nama posisi latihan (simulasi)" className="h-9 w-full rounded border border-[#CBD5E1] px-2.5 text-[12px]" />
                    <select value={nodeAgency} onChange={(e) => setNodeAgency(e.target.value)} className="h-9 w-full rounded border border-[#CBD5E1] bg-white px-2.5 text-[12px]">
                      {plan.payload.agencyAssignments.map((ag) => (
                        <option key={ag.agencyCode} value={ag.agencyCode}>{ag.agencyCode}</option>
                      ))}
                    </select>
                    <select value={nodeParent} onChange={(e) => setNodeParent(e.target.value)} className="h-9 w-full rounded border border-[#CBD5E1] bg-white px-2.5 text-[12px]">
                      <option value="">Puncak Hierarki (Root)</option>
                      {plan.payload.commandNodes.map((n) => (
                        <option key={n.nodeId} value={n.nodeId}>Melapor ke: {n.positionTitle}</option>
                      ))}
                    </select>
                    <button type="submit" className="inline-flex h-8 items-center gap-1.5 rounded bg-[#1565C0] px-3 text-[12px] font-semibold text-white">
                      <Plus className="h-3.5 w-3.5" /> Tambah Posisi
                    </button>
                  </form>
                </section>
              </div>
            )}

            {activeTab === 'raci' && (
              <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
                <h3 className="mb-1 text-[15px] font-bold text-[#0B2A4A]">Roles &amp; Responsibilities Matrix (RACI)</h3>
                <p className="mb-4 text-[12px] text-[#64748B]">
                  R = Responsible · A = Accountable · C = Consulted · I = Informed. Aktivitas tanpa A memunculkan gap pemblokir.
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-collapse text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                        <th className="px-3 py-2 font-semibold">Aktivitas</th>
                        {plan.payload.agencyAssignments.map((ag) => (
                          <th key={ag.agencyCode} className="px-3 py-2 font-mono font-semibold">{ag.agencyCode}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {raciActivities.map(([actCode, actTitle]) => (
                        <tr key={actCode}>
                          <td className="px-3 py-2.5">
                            <div className="font-mono text-[11px] text-[#64748B]">{actCode}</div>
                            <div className="font-medium text-[#101828]">{actTitle}</div>
                          </td>
                          {plan.payload.agencyAssignments.map((ag) => {
                            const match = plan.payload.raciMatrix.find((r) => r.activityCode === actCode && r.agencyCode === ag.agencyCode);
                            return (
                              <td key={ag.agencyCode} className="px-3 py-2.5">
                                <select
                                  value={match?.raciCode ?? ''}
                                  onChange={(e) => handleCycleRaci(actCode, actTitle, ag.agencyCode, e.target.value as AepRaciCode | '')}
                                  className="h-8 rounded border border-[#CBD5E1] bg-white px-2 font-mono text-[12px]"
                                >
                                  <option value="">—</option>
                                  {(Object.keys(AEP_RACI_LABELS) as AepRaciCode[]).map((c) => (
                                    <option key={c} value={c}>{c} ({AEP_RACI_LABELS[c]})</option>
                                  ))}
                                </select>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {activeTab === 'comms' && (
              <div className="grid gap-5 lg:grid-cols-12">
                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-6">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">Communication &amp; Coordination Matrix</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[12px]">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                          <th className="px-3 py-2 font-semibold">Jalur</th>
                          <th className="px-3 py-2 font-semibold">Saluran Simulasi</th>
                          <th className="px-3 py-2 font-semibold">Ref Kontak</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {plan.payload.commMatrix.map((c) => (
                          <tr key={c.rowId}>
                            <td className="px-3 py-2.5 font-mono text-[#0B2A4A]">{c.fromAgencyCode} → {c.toAgencyCode}</td>
                            <td className="px-3 py-2.5 text-[#475569]">
                              {AEP_INJECT_CHANNEL_LABELS[c.primaryChannel]} / {AEP_INJECT_CHANNEL_LABELS[c.backupChannel]}
                              <div className="text-[11px] text-[#64748B]">{c.cadenceNote}</div>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-[#64748B]">{c.contactReferenceLabel}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="space-y-4 rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-6">
                  <h3 className="text-[15px] font-bold text-[#0B2A4A]">Inter-Agency Coordination Log (Simulasi)</h3>
                  <form onSubmit={handleAddLog} className="space-y-2.5 border-b border-[#E2E8F0] pb-4">
                    <div className="grid gap-2 sm:grid-cols-3">
                      <select value={logFrom} onChange={(e) => setLogFrom(e.target.value)} className="h-8 rounded border border-[#CBD5E1] bg-white px-2 text-[12px]">
                        {plan.payload.agencyAssignments.map((ag) => <option key={ag.agencyCode} value={ag.agencyCode}>Dari: {ag.agencyCode}</option>)}
                      </select>
                      <select value={logTo} onChange={(e) => setLogTo(e.target.value)} className="h-8 rounded border border-[#CBD5E1] bg-white px-2 text-[12px]">
                        {plan.payload.agencyAssignments.map((ag) => <option key={ag.agencyCode} value={ag.agencyCode}>Ke: {ag.agencyCode}</option>)}
                      </select>
                      <select value={logChannel} onChange={(e) => setLogChannel(e.target.value as AepInjectChannel)} className="h-8 rounded border border-[#CBD5E1] bg-white px-2 text-[12px]">
                        {CHANNELS.map((ch) => <option key={ch} value={ch}>{AEP_INJECT_CHANNEL_LABELS[ch]}</option>)}
                      </select>
                    </div>
                    <input value={logMessage} onChange={(e) => setLogMessage(e.target.value)} placeholder="Ringkasan komunikasi koordinasi simulasi..." className="h-9 w-full rounded border border-[#CBD5E1] px-2.5 text-[12px]" />
                    <button type="submit" className="inline-flex h-8 items-center gap-1.5 rounded bg-[#0B2A4A] px-3 text-[12px] font-semibold text-white">
                      <Radio className="h-3.5 w-3.5" /> Catat Log Simulasi
                    </button>
                  </form>

                  <div className="divide-y divide-[#E2E8F0]">
                    {plan.coordinationLog.map((l) => (
                      <div key={l.logId} className="space-y-1 py-3 text-[12px]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-[#0B2A4A]">{l.fromAgencyCode} → {l.toAgencyCode}</span>
                          <span className="text-[#475569]">{l.coordinationStatus}</span>
                        </div>
                        <p className="text-[#101828]">{l.messageSummary}</p>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                          <span>{AEP_INJECT_CHANNEL_LABELS[l.channel]}{l.sourceTtxCoordId ? ' · Impor TTX' : ''}</span>
                          {l.coordinationStatus !== 'acknowledged' && (
                            <button type="button" onClick={() => handleAckLog(l.logId)} className="inline-flex h-6 items-center gap-1 rounded border border-[#1565C0] px-2 text-[11px] font-semibold text-[#1565C0]">
                              <Check className="h-3 w-3" /> Konfirmasi (ACK)
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {activeTab === 'gaps' && (
              <section className="rounded-lg border border-[#E2E8F0] bg-white p-5">
                <h3 className="mb-1 text-[15px] font-bold text-[#0B2A4A]">Resource &amp; Coordination Gap Identification</h3>
                <p className="mb-4 text-[12px] text-[#64748B]">
                  Deteksi deterministik berbasis ketersediaan simulasi, hierarki komando, kelengkapan RACI, dan matriks komunikasi (tanpa skor otomatis).
                </p>
                {liveGaps.length === 0 ? (
                  <p className="rounded border border-dashed border-[#86EFAC] bg-[#F0FDF4] p-6 text-center text-[13px] text-[#166534]">
                    Tidak ada kesenjangan koordinasi terdeteksi.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {liveGaps.map((g) => (
                      <div key={g.gapId} className="space-y-1 py-3.5 text-[12px]">
                        <div className="flex flex-wrap items-center gap-x-2">
                          <span className={`font-mono font-semibold uppercase ${g.severity === 'blocking' ? 'text-[#991B1B]' : g.severity === 'warning' ? 'text-[#B45309]' : 'text-[#1E40AF]'}`}>
                            {g.severity}
                          </span>
                          <span className="text-[#64748B]">·</span>
                          <span className="font-semibold text-[#0B2A4A]">{AEP_GAP_CATEGORY_LABELS[g.category]}</span>
                        </div>
                        <p className="text-[13px] font-medium text-[#101828]">{g.title}</p>
                        <p className="text-[#475569]">{g.detail}</p>
                        <p className="text-[#64748B]">Saran tinjauan: {g.recommendedReviewNote}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'governance' && (
              <div className="grid gap-5 lg:grid-cols-12">
                <section className="space-y-4 rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
                  <div>
                    <h3 className="text-[15px] font-bold text-[#0B2A4A]">Persetujuan Manusia, SoD &amp; Arsip</h3>
                    <p className="text-[12px] text-[#64748B]">
                      Status: <strong>{AEP_COORD_STATUS_LABELS[plan.status]}</strong>
                      {plan.requiresExecutiveApproval ? ' · Wajib persetujuan eksekutif (L3/L4)' : ''}
                    </p>
                  </div>

                  {plan.status === 'draft' && (
                    <button type="button" onClick={handleSubmit} className="inline-flex h-8 items-center gap-1.5 rounded bg-[#1565C0] px-3 text-[12px] font-semibold text-white">
                      Ajukan ke Tinjauan Manusia
                    </button>
                  )}
                  {plan.status === 'rejected' && (
                    <button type="button" onClick={handleReopen} className="inline-flex h-8 items-center gap-1.5 rounded border border-[#1565C0] bg-white px-3 text-[12px] font-semibold text-[#1565C0]">
                      Buka Kembali ke Draf
                    </button>
                  )}
                  {plan.status === 'in_review' && (
                    <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                      <textarea rows={2} value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} placeholder="Catatan tinjauan manusia..." className="w-full rounded border border-[#CBD5E1] p-2.5 text-[12px]" />
                      <div className="flex gap-2">
                        <button type="button" onClick={() => handleReview('approved')} className="inline-flex h-8 items-center gap-1 rounded bg-[#166534] px-3 text-[12px] font-semibold text-white"><Check className="h-3.5 w-3.5" /> Setujui</button>
                        <button type="button" onClick={() => handleReview('rejected')} className="inline-flex h-8 items-center gap-1 rounded bg-[#991B1B] px-3 text-[12px] font-semibold text-white"><X className="h-3.5 w-3.5" /> Tolak</button>
                      </div>
                    </div>
                  )}
                  {canTransitionCoordStatus(plan.status, 'archived') && (
                    <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                      <input value={archiveReason} onChange={(e) => setArchiveReason(e.target.value)} placeholder="Alasan pengarsipan (min. 3 karakter)" className="h-9 w-full rounded border border-[#CBD5E1] px-2.5 text-[12px]" />
                      <button type="button" onClick={handleArchive} className="inline-flex h-8 items-center gap-1.5 rounded bg-[#0B2A4A] px-3 text-[12px] font-semibold text-white">
                        <Archive className="h-3.5 w-3.5" /> Arsipkan Rencana
                      </button>
                    </div>
                  )}
                  <div className="space-y-1 border-t border-[#E2E8F0] pt-3 text-[12px] text-[#475569]">
                    <p>Dibuat oleh: {plan.createdByName}</p>
                    <p>Ditinjau oleh: {plan.reviewedByName ?? '-'}</p>
                    <p>Catatan tinjauan: {plan.reviewComment || '-'}</p>
                    <p className="font-mono text-[11px] text-[#64748B]">Integritas: {plan.snapshotSha256}</p>
                  </div>
                </section>

                <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
                  <h3 className="mb-3 text-[15px] font-bold text-[#0B2A4A]">Audit Trail Interaksi Preview ({auditLog.length})</h3>
                  <div className="max-h-[420px] divide-y divide-[#E2E8F0] overflow-y-auto">
                    {auditLog.map((a) => (
                      <div key={a.id} className="py-2.5 text-[12px]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-[#0B2A4A]">{a.action}</span>
                          <span className={`font-mono text-[11px] font-semibold ${a.result === 'DENIED' ? 'text-[#991B1B]' : 'text-[#166534]'}`}>{a.result}</span>
                        </div>
                        <p className="text-[#101828]">{a.detail}</p>
                        <p className="text-[11px] text-[#64748B]">{a.actor} ({a.role}) · {a.at}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
