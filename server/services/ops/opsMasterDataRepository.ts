/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 01)
 * Isolated Operational Master Data Repository (In-Memory Adapter Only).
 *
 * Zero live Firestore mutations · Atomic snapshot/restore for audit-failure rollback.
 */
import type { OpsMasterDomain, OpsMasterRecord } from '../../../shared/opsMasterData.ts';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface OpsMasterDataRepository {
  findById(recordId: string): OpsMasterRecord | null;
  findAll(): OpsMasterRecord[];
  findLatestByKey(
    airportCode: string,
    domain: OpsMasterDomain,
    code: string
  ): OpsMasterRecord | null;
  findVersionGroup(versionGroupId: string): OpsMasterRecord[];
  save(record: OpsMasterRecord): void;
  /** Used ONLY for internal tamper-detection tests or transactional rollback. */
  createSnapshot(): Map<string, OpsMasterRecord>;
  restoreSnapshot(snapshot: Map<string, OpsMasterRecord>): void;
}

export class InMemoryOpsMasterDataRepository implements OpsMasterDataRepository {
  private readonly records = new Map<string, OpsMasterRecord>();

  public findById(recordId: string): OpsMasterRecord | null {
    const found = this.records.get(recordId);
    return found ? clone(found) : null;
  }

  public findAll(): OpsMasterRecord[] {
    return Array.from(this.records.values()).map((rec) => clone(rec));
  }

  public findLatestByKey(
    airportCode: string,
    domain: OpsMasterDomain,
    code: string
  ): OpsMasterRecord | null {
    const normalizedCode = code.trim().toUpperCase();
    for (const rec of this.records.values()) {
      if (
        rec.isLatestVersion &&
        rec.airportCode === airportCode &&
        rec.domain === domain &&
        rec.code.toUpperCase() === normalizedCode
      ) {
        return clone(rec);
      }
    }
    return null;
  }

  public findVersionGroup(versionGroupId: string): OpsMasterRecord[] {
    return Array.from(this.records.values())
      .filter((rec) => rec.versionGroupId === versionGroupId)
      .sort((a, b) => a.version - b.version)
      .map((rec) => clone(rec));
  }

  public save(record: OpsMasterRecord): void {
    this.records.set(record.recordId, clone(record));
  }

  public createSnapshot(): Map<string, OpsMasterRecord> {
    const snap = new Map<string, OpsMasterRecord>();
    for (const [k, v] of this.records.entries()) {
      snap.set(k, clone(v));
    }
    return snap;
  }

  public restoreSnapshot(snapshot: Map<string, OpsMasterRecord>): void {
    this.records.clear();
    for (const [k, v] of snapshot.entries()) {
      this.records.set(k, clone(v));
    }
  }
}
