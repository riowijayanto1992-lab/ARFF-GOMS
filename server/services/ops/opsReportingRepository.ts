/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 07)
 * Isolated Operational Activity & Daily Reporting Repository (In-Memory Adapter Only).
 *
 * NOTE: ZERO duplicated personnel, fleet, equipment, agent, defect, WO, or category storage!
 * Only stores logbook entries, deviations, shift handovers, and versioned report snapshots.
 * Zero live Firestore mutations · Atomic snapshot/restore for audit-failure rollback.
 */
import type {
  OpsDailyLogbookEntry,
  OpsOperationalDeviationRecord,
  OpsOperationalReportRecord,
  OpsShiftHandoverRecord,
} from '../../../shared/opsReporting.ts';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface OpsReportingRepoSnapshot {
  logbook: Map<string, OpsDailyLogbookEntry>;
  deviations: Map<string, OpsOperationalDeviationRecord>;
  handovers: Map<string, OpsShiftHandoverRecord>;
  reports: Map<string, OpsOperationalReportRecord>;
}

export interface OpsReportingRepository {
  findAllLogbook(): OpsDailyLogbookEntry[];
  saveLogbook(entry: OpsDailyLogbookEntry): void;

  findDeviationById(deviationId: string): OpsOperationalDeviationRecord | null;
  findAllDeviations(): OpsOperationalDeviationRecord[];
  saveDeviation(record: OpsOperationalDeviationRecord): void;

  findHandoverById(handoverId: string): OpsShiftHandoverRecord | null;
  findAllHandovers(): OpsShiftHandoverRecord[];
  saveHandover(record: OpsShiftHandoverRecord): void;

  findReportById(recordId: string): OpsOperationalReportRecord | null;
  findReportByCode(airportCode: string, reportCode: string): OpsOperationalReportRecord | null;
  findAllReports(): OpsOperationalReportRecord[];
  findReportVersionGroup(versionGroupId: string): OpsOperationalReportRecord[];
  saveReport(record: OpsOperationalReportRecord): void;

  createSnapshot(): OpsReportingRepoSnapshot;
  restoreSnapshot(snapshot: OpsReportingRepoSnapshot): void;
}

export class InMemoryOpsReportingRepository implements OpsReportingRepository {
  private readonly logbook = new Map<string, OpsDailyLogbookEntry>();
  private readonly deviations = new Map<string, OpsOperationalDeviationRecord>();
  private readonly handovers = new Map<string, OpsShiftHandoverRecord>();
  private readonly reports = new Map<string, OpsOperationalReportRecord>();

  public findAllLogbook(): OpsDailyLogbookEntry[] {
    return Array.from(this.logbook.values()).map((r) => clone(r));
  }

  public saveLogbook(entry: OpsDailyLogbookEntry): void {
    this.logbook.set(entry.entryId, clone(entry));
  }

  public findDeviationById(deviationId: string): OpsOperationalDeviationRecord | null {
    const found = this.deviations.get(deviationId);
    return found ? clone(found) : null;
  }

  public findAllDeviations(): OpsOperationalDeviationRecord[] {
    return Array.from(this.deviations.values()).map((r) => clone(r));
  }

  public saveDeviation(record: OpsOperationalDeviationRecord): void {
    this.deviations.set(record.deviationId, clone(record));
  }

  public findHandoverById(handoverId: string): OpsShiftHandoverRecord | null {
    const found = this.handovers.get(handoverId);
    return found ? clone(found) : null;
  }

  public findAllHandovers(): OpsShiftHandoverRecord[] {
    return Array.from(this.handovers.values()).map((r) => clone(r));
  }

  public saveHandover(record: OpsShiftHandoverRecord): void {
    this.handovers.set(record.handoverId, clone(record));
  }

  public findReportById(recordId: string): OpsOperationalReportRecord | null {
    const found = this.reports.get(recordId);
    return found ? clone(found) : null;
  }

  public findReportByCode(
    airportCode: string,
    reportCode: string
  ): OpsOperationalReportRecord | null {
    const code = reportCode.trim().toUpperCase();
    for (const r of this.reports.values()) {
      if (r.isLatestVersion && r.airportCode === airportCode && r.reportCode.toUpperCase() === code) {
        return clone(r);
      }
    }
    return null;
  }

  public findAllReports(): OpsOperationalReportRecord[] {
    return Array.from(this.reports.values()).map((r) => clone(r));
  }

  public findReportVersionGroup(versionGroupId: string): OpsOperationalReportRecord[] {
    return Array.from(this.reports.values())
      .filter((r) => r.versionGroupId === versionGroupId)
      .sort((a, b) => a.version - b.version)
      .map((r) => clone(r));
  }

  public saveReport(record: OpsOperationalReportRecord): void {
    this.reports.set(record.recordId, clone(record));
  }

  public createSnapshot(): OpsReportingRepoSnapshot {
    const copy = <T>(m: Map<string, T>) => {
      const out = new Map<string, T>();
      for (const [k, v] of m.entries()) out.set(k, clone(v));
      return out;
    };
    return {
      logbook: copy(this.logbook),
      deviations: copy(this.deviations),
      handovers: copy(this.handovers),
      reports: copy(this.reports),
    };
  }

  public restoreSnapshot(snapshot: OpsReportingRepoSnapshot): void {
    const restore = <T>(t: Map<string, T>, s: Map<string, T>) => {
      t.clear();
      for (const [k, v] of s.entries()) t.set(k, clone(v));
    };
    restore(this.logbook, snapshot.logbook);
    restore(this.deviations, snapshot.deviations);
    restore(this.handovers, snapshot.handovers);
    restore(this.reports, snapshot.reports);
  }
}
