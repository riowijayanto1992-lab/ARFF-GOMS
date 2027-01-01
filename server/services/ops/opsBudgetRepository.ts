/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 08)
 * Isolated Resource & Budget Planning Repository (In-Memory Adapter Only).
 *
 * NOTE: ZERO duplicated master data, personnel, fleet, equipment, agent, maintenance,
 * readiness, or reporting storage! Stores strictly versioned budget plan lines and
 * synthetic realization entries. Zero live Firestore mutations.
 */
import type {
  OpsBudgetPlanLine,
  OpsBudgetRealizationRecord,
} from '../../../shared/opsBudget.ts';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface OpsBudgetRepoSnapshot {
  plans: Map<string, OpsBudgetPlanLine>;
  realizations: Map<string, OpsBudgetRealizationRecord>;
  doubleCountingPreventedCount: number;
}

export interface OpsBudgetRepository {
  findPlanById(recordId: string): OpsBudgetPlanLine | null;
  findPlanByCode(airportCode: string, planCode: string): OpsBudgetPlanLine | null;
  findAllPlans(): OpsBudgetPlanLine[];
  findPlanVersionGroup(versionGroupId: string): OpsBudgetPlanLine[];
  savePlan(record: OpsBudgetPlanLine): void;

  findRealizationById(realizationId: string): OpsBudgetRealizationRecord | null;
  findAllRealizations(): OpsBudgetRealizationRecord[];
  saveRealization(record: OpsBudgetRealizationRecord): void;

  getDoubleCountingPreventedCount(): number;
  incrementDoubleCountingPreventedCount(): void;

  createSnapshot(): OpsBudgetRepoSnapshot;
  restoreSnapshot(snapshot: OpsBudgetRepoSnapshot): void;
}

export class InMemoryOpsBudgetRepository implements OpsBudgetRepository {
  private readonly plans = new Map<string, OpsBudgetPlanLine>();
  private readonly realizations = new Map<string, OpsBudgetRealizationRecord>();
  private doubleCountingPreventedCount = 0;

  public findPlanById(recordId: string): OpsBudgetPlanLine | null {
    const found = this.plans.get(recordId);
    return found ? clone(found) : null;
  }

  public findPlanByCode(airportCode: string, planCode: string): OpsBudgetPlanLine | null {
    const code = planCode.trim().toUpperCase();
    for (const p of this.plans.values()) {
      if (p.isLatestVersion && p.airportCode === airportCode && p.planCode.toUpperCase() === code) {
        return clone(p);
      }
    }
    return null;
  }

  public findAllPlans(): OpsBudgetPlanLine[] {
    return Array.from(this.plans.values()).map((p) => clone(p));
  }

  public findPlanVersionGroup(versionGroupId: string): OpsBudgetPlanLine[] {
    return Array.from(this.plans.values())
      .filter((p) => p.versionGroupId === versionGroupId)
      .sort((a, b) => a.version - b.version)
      .map((p) => clone(p));
  }

  public savePlan(record: OpsBudgetPlanLine): void {
    this.plans.set(record.recordId, clone(record));
  }

  public findRealizationById(realizationId: string): OpsBudgetRealizationRecord | null {
    const found = this.realizations.get(realizationId);
    return found ? clone(found) : null;
  }

  public findAllRealizations(): OpsBudgetRealizationRecord[] {
    return Array.from(this.realizations.values()).map((r) => clone(r));
  }

  public saveRealization(record: OpsBudgetRealizationRecord): void {
    this.realizations.set(record.realizationId, clone(record));
  }

  public getDoubleCountingPreventedCount(): number {
    return this.doubleCountingPreventedCount;
  }

  public incrementDoubleCountingPreventedCount(): void {
    this.doubleCountingPreventedCount += 1;
  }

  public createSnapshot(): OpsBudgetRepoSnapshot {
    const copy = <T>(m: Map<string, T>) => {
      const out = new Map<string, T>();
      for (const [k, v] of m.entries()) out.set(k, clone(v));
      return out;
    };
    return {
      plans: copy(this.plans),
      realizations: copy(this.realizations),
      doubleCountingPreventedCount: this.doubleCountingPreventedCount,
    };
  }

  public restoreSnapshot(snapshot: OpsBudgetRepoSnapshot): void {
    const restore = <T>(t: Map<string, T>, s: Map<string, T>) => {
      t.clear();
      for (const [k, v] of s.entries()) t.set(k, clone(v));
    };
    restore(this.plans, snapshot.plans);
    restore(this.realizations, snapshot.realizations);
    this.doubleCountingPreventedCount = snapshot.doubleCountingPreventedCount;
  }
}
