/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 05)
 * Isolated Inspection & Maintenance Repository (In-Memory Adapter Only).
 *
 * NOTE: Zero duplicated defect storage — defects are federated read-only from Inc. 03 & Inc. 04!
 * Zero live Firestore mutations · Atomic snapshot/restore for audit-failure rollback.
 */
import type {
  OpsDowntimeLog,
  OpsFunctionalTestRecord,
  OpsInspectionRecord,
  OpsMaintenanceScheduleRecord,
  OpsRtsVerificationRecord,
  OpsWorkOrderRecord,
} from '../../../shared/opsMaintenance.ts';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface OpsMaintenanceRepoSnapshot {
  schedules: Map<string, OpsMaintenanceScheduleRecord>;
  inspections: Map<string, OpsInspectionRecord>;
  workOrders: Map<string, OpsWorkOrderRecord>;
  functionalTests: Map<string, OpsFunctionalTestRecord>;
  downtimes: Map<string, OpsDowntimeLog>;
  rtsVerifications: Map<string, OpsRtsVerificationRecord>;
}

export interface OpsMaintenanceRepository {
  findScheduleById(recordId: string): OpsMaintenanceScheduleRecord | null;
  findScheduleByCode(airportCode: string, scheduleCode: string): OpsMaintenanceScheduleRecord | null;
  findAllSchedules(): OpsMaintenanceScheduleRecord[];
  findScheduleVersionGroup(versionGroupId: string): OpsMaintenanceScheduleRecord[];
  saveSchedule(record: OpsMaintenanceScheduleRecord): void;

  findAllInspections(): OpsInspectionRecord[];
  saveInspection(record: OpsInspectionRecord): void;

  findWorkOrderById(workOrderId: string): OpsWorkOrderRecord | null;
  findAllWorkOrders(): OpsWorkOrderRecord[];
  saveWorkOrder(record: OpsWorkOrderRecord): void;

  findAllFunctionalTests(): OpsFunctionalTestRecord[];
  saveFunctionalTest(record: OpsFunctionalTestRecord): void;

  findDowntimeById(downtimeId: string): OpsDowntimeLog | null;
  findAllDowntimes(): OpsDowntimeLog[];
  saveDowntime(record: OpsDowntimeLog): void;

  findRtsById(rtsId: string): OpsRtsVerificationRecord | null;
  findAllRts(): OpsRtsVerificationRecord[];
  saveRts(record: OpsRtsVerificationRecord): void;

  createSnapshot(): OpsMaintenanceRepoSnapshot;
  restoreSnapshot(snapshot: OpsMaintenanceRepoSnapshot): void;
}

export class InMemoryOpsMaintenanceRepository implements OpsMaintenanceRepository {
  private readonly schedules = new Map<string, OpsMaintenanceScheduleRecord>();
  private readonly inspections = new Map<string, OpsInspectionRecord>();
  private readonly workOrders = new Map<string, OpsWorkOrderRecord>();
  private readonly functionalTests = new Map<string, OpsFunctionalTestRecord>();
  private readonly downtimes = new Map<string, OpsDowntimeLog>();
  private readonly rtsVerifications = new Map<string, OpsRtsVerificationRecord>();

  public findScheduleById(recordId: string): OpsMaintenanceScheduleRecord | null {
    const found = this.schedules.get(recordId);
    return found ? clone(found) : null;
  }

  public findScheduleByCode(
    airportCode: string,
    scheduleCode: string
  ): OpsMaintenanceScheduleRecord | null {
    const code = scheduleCode.trim().toUpperCase();
    for (const s of this.schedules.values()) {
      if (s.isLatestVersion && s.airportCode === airportCode && s.scheduleCode.toUpperCase() === code) {
        return clone(s);
      }
    }
    return null;
  }

  public findAllSchedules(): OpsMaintenanceScheduleRecord[] {
    return Array.from(this.schedules.values()).map((r) => clone(r));
  }

  public findScheduleVersionGroup(versionGroupId: string): OpsMaintenanceScheduleRecord[] {
    return Array.from(this.schedules.values())
      .filter((r) => r.versionGroupId === versionGroupId)
      .sort((a, b) => a.version - b.version)
      .map((r) => clone(r));
  }

  public saveSchedule(record: OpsMaintenanceScheduleRecord): void {
    this.schedules.set(record.recordId, clone(record));
  }

  public findAllInspections(): OpsInspectionRecord[] {
    return Array.from(this.inspections.values()).map((r) => clone(r));
  }

  public saveInspection(record: OpsInspectionRecord): void {
    this.inspections.set(record.inspectionId, clone(record));
  }

  public findWorkOrderById(workOrderId: string): OpsWorkOrderRecord | null {
    const found = this.workOrders.get(workOrderId);
    return found ? clone(found) : null;
  }

  public findAllWorkOrders(): OpsWorkOrderRecord[] {
    return Array.from(this.workOrders.values()).map((r) => clone(r));
  }

  public saveWorkOrder(record: OpsWorkOrderRecord): void {
    this.workOrders.set(record.workOrderId, clone(record));
  }

  public findAllFunctionalTests(): OpsFunctionalTestRecord[] {
    return Array.from(this.functionalTests.values()).map((r) => clone(r));
  }

  public saveFunctionalTest(record: OpsFunctionalTestRecord): void {
    this.functionalTests.set(record.testId, clone(record));
  }

  public findDowntimeById(downtimeId: string): OpsDowntimeLog | null {
    const found = this.downtimes.get(downtimeId);
    return found ? clone(found) : null;
  }

  public findAllDowntimes(): OpsDowntimeLog[] {
    return Array.from(this.downtimes.values()).map((r) => clone(r));
  }

  public saveDowntime(record: OpsDowntimeLog): void {
    this.downtimes.set(record.downtimeId, clone(record));
  }

  public findRtsById(rtsId: string): OpsRtsVerificationRecord | null {
    const found = this.rtsVerifications.get(rtsId);
    return found ? clone(found) : null;
  }

  public findAllRts(): OpsRtsVerificationRecord[] {
    return Array.from(this.rtsVerifications.values()).map((r) => clone(r));
  }

  public saveRts(record: OpsRtsVerificationRecord): void {
    this.rtsVerifications.set(record.rtsId, clone(record));
  }

  public createSnapshot(): OpsMaintenanceRepoSnapshot {
    const copy = <T>(m: Map<string, T>) => {
      const out = new Map<string, T>();
      for (const [k, v] of m.entries()) out.set(k, clone(v));
      return out;
    };
    return {
      schedules: copy(this.schedules),
      inspections: copy(this.inspections),
      workOrders: copy(this.workOrders),
      functionalTests: copy(this.functionalTests),
      downtimes: copy(this.downtimes),
      rtsVerifications: copy(this.rtsVerifications),
    };
  }

  public restoreSnapshot(snapshot: OpsMaintenanceRepoSnapshot): void {
    const restore = <T>(t: Map<string, T>, s: Map<string, T>) => {
      t.clear();
      for (const [k, v] of s.entries()) t.set(k, clone(v));
    };
    restore(this.schedules, snapshot.schedules);
    restore(this.inspections, snapshot.inspections);
    restore(this.workOrders, snapshot.workOrders);
    restore(this.functionalTests, snapshot.functionalTests);
    restore(this.downtimes, snapshot.downtimes);
    restore(this.rtsVerifications, snapshot.rtsVerifications);
  }
}
