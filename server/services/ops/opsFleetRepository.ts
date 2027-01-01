/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 03)
 * Isolated Vehicle & Fleet Repository (In-Memory Adapter Only).
 *
 * Zero live Firestore mutations · Atomic snapshot/restore for audit-failure rollback.
 */
import type {
  OpsVehicleDefect,
  OpsVehicleRecord,
  OpsVehicleUsageLog,
} from '../../../shared/opsFleet.ts';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface OpsFleetRepoSnapshot {
  vehicles: Map<string, OpsVehicleRecord>;
  usageLogs: Map<string, OpsVehicleUsageLog>;
  defects: Map<string, OpsVehicleDefect>;
}

export interface OpsFleetRepository {
  findVehicleById(recordId: string): OpsVehicleRecord | null;
  findVehicleByCallSign(airportCode: string, callSign: string): OpsVehicleRecord | null;
  findAllVehicles(): OpsVehicleRecord[];
  findVehicleVersionGroup(versionGroupId: string): OpsVehicleRecord[];
  saveVehicle(record: OpsVehicleRecord): void;

  findAllUsageLogs(): OpsVehicleUsageLog[];
  saveUsageLog(log: OpsVehicleUsageLog): void;

  findDefectById(defectId: string): OpsVehicleDefect | null;
  findAllDefects(): OpsVehicleDefect[];
  saveDefect(defect: OpsVehicleDefect): void;

  createSnapshot(): OpsFleetRepoSnapshot;
  restoreSnapshot(snapshot: OpsFleetRepoSnapshot): void;
}

export class InMemoryOpsFleetRepository implements OpsFleetRepository {
  private readonly vehicles = new Map<string, OpsVehicleRecord>();
  private readonly usageLogs = new Map<string, OpsVehicleUsageLog>();
  private readonly defects = new Map<string, OpsVehicleDefect>();

  public findVehicleById(recordId: string): OpsVehicleRecord | null {
    const found = this.vehicles.get(recordId);
    return found ? clone(found) : null;
  }

  public findVehicleByCallSign(airportCode: string, callSign: string): OpsVehicleRecord | null {
    const cs = callSign.trim().toUpperCase();
    for (const v of this.vehicles.values()) {
      if (v.isLatestVersion && v.airportCode === airportCode && v.callSign.toUpperCase() === cs) {
        return clone(v);
      }
    }
    return null;
  }

  public findAllVehicles(): OpsVehicleRecord[] {
    return Array.from(this.vehicles.values()).map((r) => clone(r));
  }

  public findVehicleVersionGroup(versionGroupId: string): OpsVehicleRecord[] {
    return Array.from(this.vehicles.values())
      .filter((r) => r.versionGroupId === versionGroupId)
      .sort((a, b) => a.version - b.version)
      .map((r) => clone(r));
  }

  public saveVehicle(record: OpsVehicleRecord): void {
    this.vehicles.set(record.recordId, clone(record));
  }

  public findAllUsageLogs(): OpsVehicleUsageLog[] {
    return Array.from(this.usageLogs.values()).map((r) => clone(r));
  }

  public saveUsageLog(log: OpsVehicleUsageLog): void {
    this.usageLogs.set(log.usageLogId, clone(log));
  }

  public findDefectById(defectId: string): OpsVehicleDefect | null {
    const found = this.defects.get(defectId);
    return found ? clone(found) : null;
  }

  public findAllDefects(): OpsVehicleDefect[] {
    return Array.from(this.defects.values()).map((r) => clone(r));
  }

  public saveDefect(defect: OpsVehicleDefect): void {
    this.defects.set(defect.defectId, clone(defect));
  }

  public createSnapshot(): OpsFleetRepoSnapshot {
    const copy = <T>(m: Map<string, T>) => {
      const out = new Map<string, T>();
      for (const [k, v] of m.entries()) out.set(k, clone(v));
      return out;
    };
    return {
      vehicles: copy(this.vehicles),
      usageLogs: copy(this.usageLogs),
      defects: copy(this.defects),
    };
  }

  public restoreSnapshot(snapshot: OpsFleetRepoSnapshot): void {
    const restore = <T>(t: Map<string, T>, s: Map<string, T>) => {
      t.clear();
      for (const [k, v] of s.entries()) t.set(k, clone(v));
    };
    restore(this.vehicles, snapshot.vehicles);
    restore(this.usageLogs, snapshot.usageLogs);
    restore(this.defects, snapshot.defects);
  }
}
