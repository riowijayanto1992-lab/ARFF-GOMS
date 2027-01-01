/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 02)
 * Isolated Personnel & Shift Repository (In-Memory Adapter Only).
 *
 * Zero live Firestore mutations · Atomic snapshot/restore for audit-failure rollback.
 */
import type {
  OpsAttendanceRecord,
  OpsDutyPosition,
  OpsLicenseStatusSummary,
  OpsPersonnelProfile,
  OpsPletonShiftTemplate,
  OpsRosterEntry,
} from '../../../shared/opsPersonnel.ts';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface OpsPersonnelRepoSnapshot {
  profiles: Map<string, OpsPersonnelProfile>;
  positions: Map<string, OpsDutyPosition>;
  templates: Map<string, OpsPletonShiftTemplate>;
  rosters: Map<string, OpsRosterEntry>;
  attendance: Map<string, OpsAttendanceRecord>;
  licenses: Map<string, OpsLicenseStatusSummary>;
}

export interface OpsPersonnelRepository {
  findProfileById(recordId: string): OpsPersonnelProfile | null;
  findProfileByEmployeeCode(airportCode: string, employeeCode: string): OpsPersonnelProfile | null;
  findAllProfiles(): OpsPersonnelProfile[];
  saveProfile(profile: OpsPersonnelProfile): void;

  findPositionByCode(airportCode: string, positionCode: string): OpsDutyPosition | null;
  findAllPositions(): OpsDutyPosition[];
  savePosition(position: OpsDutyPosition): void;

  findTemplateByShiftCode(airportCode: string, shiftCode: string): OpsPletonShiftTemplate | null;
  findAllTemplates(): OpsPletonShiftTemplate[];
  saveTemplate(template: OpsPletonShiftTemplate): void;

  findRosterById(recordId: string): OpsRosterEntry | null;
  findAllRosters(): OpsRosterEntry[];
  findRosterVersionGroup(versionGroupId: string): OpsRosterEntry[];
  saveRoster(entry: OpsRosterEntry): void;

  findAllAttendance(): OpsAttendanceRecord[];
  findAttendanceByRosterAndPersonnel(rosterEntryId: string, personnelId: string): OpsAttendanceRecord | null;
  saveAttendance(record: OpsAttendanceRecord): void;

  findAllLicenses(): OpsLicenseStatusSummary[];
  saveLicense(summary: OpsLicenseStatusSummary): void;

  createSnapshot(): OpsPersonnelRepoSnapshot;
  restoreSnapshot(snapshot: OpsPersonnelRepoSnapshot): void;
}

export class InMemoryOpsPersonnelRepository implements OpsPersonnelRepository {
  private readonly profiles = new Map<string, OpsPersonnelProfile>();
  private readonly positions = new Map<string, OpsDutyPosition>();
  private readonly templates = new Map<string, OpsPletonShiftTemplate>();
  private readonly rosters = new Map<string, OpsRosterEntry>();
  private readonly attendance = new Map<string, OpsAttendanceRecord>();
  private readonly licenses = new Map<string, OpsLicenseStatusSummary>();

  public findProfileById(recordId: string): OpsPersonnelProfile | null {
    const found = this.profiles.get(recordId);
    return found ? clone(found) : null;
  }

  public findProfileByEmployeeCode(
    airportCode: string,
    employeeCode: string
  ): OpsPersonnelProfile | null {
    const code = employeeCode.trim().toUpperCase();
    for (const p of this.profiles.values()) {
      if (p.isLatestVersion && p.airportCode === airportCode && p.employeeCode.toUpperCase() === code) {
        return clone(p);
      }
    }
    return null;
  }

  public findAllProfiles(): OpsPersonnelProfile[] {
    return Array.from(this.profiles.values()).map((r) => clone(r));
  }

  public saveProfile(profile: OpsPersonnelProfile): void {
    this.profiles.set(profile.recordId, clone(profile));
  }

  public findPositionByCode(airportCode: string, positionCode: string): OpsDutyPosition | null {
    const code = positionCode.trim().toUpperCase();
    for (const p of this.positions.values()) {
      if (p.airportCode === airportCode && p.positionCode.toUpperCase() === code) {
        return clone(p);
      }
    }
    return null;
  }

  public findAllPositions(): OpsDutyPosition[] {
    return Array.from(this.positions.values()).map((r) => clone(r));
  }

  public savePosition(position: OpsDutyPosition): void {
    this.positions.set(position.positionId, clone(position));
  }

  public findTemplateByShiftCode(
    airportCode: string,
    shiftCode: string
  ): OpsPletonShiftTemplate | null {
    const code = shiftCode.trim().toUpperCase();
    for (const t of this.templates.values()) {
      if (t.airportCode === airportCode && t.shiftCode.toUpperCase() === code) {
        return clone(t);
      }
    }
    return null;
  }

  public findAllTemplates(): OpsPletonShiftTemplate[] {
    return Array.from(this.templates.values()).map((r) => clone(r));
  }

  public saveTemplate(template: OpsPletonShiftTemplate): void {
    this.templates.set(template.templateId, clone(template));
  }

  public findRosterById(recordId: string): OpsRosterEntry | null {
    const found = this.rosters.get(recordId);
    return found ? clone(found) : null;
  }

  public findAllRosters(): OpsRosterEntry[] {
    return Array.from(this.rosters.values()).map((r) => clone(r));
  }

  public findRosterVersionGroup(versionGroupId: string): OpsRosterEntry[] {
    return Array.from(this.rosters.values())
      .filter((r) => r.versionGroupId === versionGroupId)
      .sort((a, b) => a.version - b.version)
      .map((r) => clone(r));
  }

  public saveRoster(entry: OpsRosterEntry): void {
    this.rosters.set(entry.recordId, clone(entry));
  }

  public findAllAttendance(): OpsAttendanceRecord[] {
    return Array.from(this.attendance.values()).map((r) => clone(r));
  }

  public findAttendanceByRosterAndPersonnel(
    rosterEntryId: string,
    personnelId: string
  ): OpsAttendanceRecord | null {
    for (const a of this.attendance.values()) {
      if (a.rosterEntryId === rosterEntryId && a.personnelId === personnelId) {
        return clone(a);
      }
    }
    return null;
  }

  public saveAttendance(record: OpsAttendanceRecord): void {
    this.attendance.set(record.attendanceId, clone(record));
  }

  public findAllLicenses(): OpsLicenseStatusSummary[] {
    return Array.from(this.licenses.values()).map((r) => clone(r));
  }

  public saveLicense(summary: OpsLicenseStatusSummary): void {
    this.licenses.set(summary.summaryId, clone(summary));
  }

  public createSnapshot(): OpsPersonnelRepoSnapshot {
    const copyMap = <T>(m: Map<string, T>) => {
      const out = new Map<string, T>();
      for (const [k, v] of m.entries()) out.set(k, clone(v));
      return out;
    };
    return {
      profiles: copyMap(this.profiles),
      positions: copyMap(this.positions),
      templates: copyMap(this.templates),
      rosters: copyMap(this.rosters),
      attendance: copyMap(this.attendance),
      licenses: copyMap(this.licenses),
    };
  }

  public restoreSnapshot(snapshot: OpsPersonnelRepoSnapshot): void {
    const restoreMap = <T>(target: Map<string, T>, src: Map<string, T>) => {
      target.clear();
      for (const [k, v] of src.entries()) target.set(k, clone(v));
    };
    restoreMap(this.profiles, snapshot.profiles);
    restoreMap(this.positions, snapshot.positions);
    restoreMap(this.templates, snapshot.templates);
    restoreMap(this.rosters, snapshot.rosters);
    restoreMap(this.attendance, snapshot.attendance);
    restoreMap(this.licenses, snapshot.licenses);
  }
}
