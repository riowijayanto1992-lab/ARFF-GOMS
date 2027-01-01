/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 06)
 * Isolated ARFF Category & Operational Readiness Repository (In-Memory Adapter Only).
 *
 * NOTE: ZERO duplicated personnel, vehicle, equipment, agent, defect, or work order storage!
 * Only stores versioned category references and immutable assessment snapshots.
 * Zero live Firestore mutations · Atomic snapshot/restore for audit-failure rollback.
 */
import type {
  OpsArffCategoryReferenceRecord,
  OpsReadinessAssessmentRecord,
} from '../../../shared/opsReadiness.ts';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface OpsReadinessRepoSnapshot {
  categoryRefs: Map<string, OpsArffCategoryReferenceRecord>;
  assessments: Map<string, OpsReadinessAssessmentRecord>;
}

export interface OpsReadinessRepository {
  findCategoryRefById(recordId: string): OpsArffCategoryReferenceRecord | null;
  findCategoryRefByCode(
    airportCode: string,
    categoryRefCode: string
  ): OpsArffCategoryReferenceRecord | null;
  findAllCategoryRefs(): OpsArffCategoryReferenceRecord[];
  findCategoryRefVersionGroup(versionGroupId: string): OpsArffCategoryReferenceRecord[];
  saveCategoryRef(record: OpsArffCategoryReferenceRecord): void;

  findAssessmentById(assessmentId: string): OpsReadinessAssessmentRecord | null;
  findAllAssessments(): OpsReadinessAssessmentRecord[];
  saveAssessment(record: OpsReadinessAssessmentRecord): void;

  createSnapshot(): OpsReadinessRepoSnapshot;
  restoreSnapshot(snapshot: OpsReadinessRepoSnapshot): void;
}

export class InMemoryOpsReadinessRepository implements OpsReadinessRepository {
  private readonly categoryRefs = new Map<string, OpsArffCategoryReferenceRecord>();
  private readonly assessments = new Map<string, OpsReadinessAssessmentRecord>();

  public findCategoryRefById(recordId: string): OpsArffCategoryReferenceRecord | null {
    const found = this.categoryRefs.get(recordId);
    return found ? clone(found) : null;
  }

  public findCategoryRefByCode(
    airportCode: string,
    categoryRefCode: string
  ): OpsArffCategoryReferenceRecord | null {
    const code = categoryRefCode.trim().toUpperCase();
    for (const r of this.categoryRefs.values()) {
      if (
        r.isLatestVersion &&
        r.airportCode === airportCode &&
        r.categoryRefCode.toUpperCase() === code
      ) {
        return clone(r);
      }
    }
    return null;
  }

  public findAllCategoryRefs(): OpsArffCategoryReferenceRecord[] {
    return Array.from(this.categoryRefs.values()).map((r) => clone(r));
  }

  public findCategoryRefVersionGroup(versionGroupId: string): OpsArffCategoryReferenceRecord[] {
    return Array.from(this.categoryRefs.values())
      .filter((r) => r.versionGroupId === versionGroupId)
      .sort((a, b) => a.version - b.version)
      .map((r) => clone(r));
  }

  public saveCategoryRef(record: OpsArffCategoryReferenceRecord): void {
    this.categoryRefs.set(record.recordId, clone(record));
  }

  public findAssessmentById(assessmentId: string): OpsReadinessAssessmentRecord | null {
    const found = this.assessments.get(assessmentId);
    return found ? clone(found) : null;
  }

  public findAllAssessments(): OpsReadinessAssessmentRecord[] {
    return Array.from(this.assessments.values()).map((r) => clone(r));
  }

  public saveAssessment(record: OpsReadinessAssessmentRecord): void {
    this.assessments.set(record.assessmentId, clone(record));
  }

  public createSnapshot(): OpsReadinessRepoSnapshot {
    const copy = <T>(m: Map<string, T>) => {
      const out = new Map<string, T>();
      for (const [k, v] of m.entries()) out.set(k, clone(v));
      return out;
    };
    return {
      categoryRefs: copy(this.categoryRefs),
      assessments: copy(this.assessments),
    };
  }

  public restoreSnapshot(snapshot: OpsReadinessRepoSnapshot): void {
    const restore = <T>(t: Map<string, T>, s: Map<string, T>) => {
      t.clear();
      for (const [k, v] of s.entries()) t.set(k, clone(v));
    };
    restore(this.categoryRefs, snapshot.categoryRefs);
    restore(this.assessments, snapshot.assessments);
  }
}
