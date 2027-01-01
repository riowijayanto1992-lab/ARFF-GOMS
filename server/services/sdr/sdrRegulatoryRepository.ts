/**
 * ARFF CORE — CR-SDR-001 (SDR-01)
 * Isolated Regulatory Knowledge Architecture Repository (In-Memory Adapter Only).
 *
 * Zero live Firestore mutations · Atomic snapshot/restore for audit-failure rollback.
 */
import type {
  SdrRegulatoryClause,
  SdrRegulatoryRecord,
  SdrRegulatoryRelationshipRecord,
} from '../../../shared/sdrRegulatoryArchitecture.ts';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface SdrRegulatoryRepoSnapshot {
  records: Map<string, SdrRegulatoryRecord>;
  relationships: Map<string, SdrRegulatoryRelationshipRecord>;
  clauses: Map<string, SdrRegulatoryClause>;
}

export interface SdrRegulatoryRepository {
  findRecordById(recordId: string): SdrRegulatoryRecord | null;
  findRecordByNumber(airportCode: string, documentNumber: string): SdrRegulatoryRecord | null;
  findAllRecords(): SdrRegulatoryRecord[];
  findVersionGroup(versionGroupId: string): SdrRegulatoryRecord[];
  saveRecord(record: SdrRegulatoryRecord): void;

  findAllRelationships(): SdrRegulatoryRelationshipRecord[];
  saveRelationship(rel: SdrRegulatoryRelationshipRecord): void;

  findClauseById(clauseId: string): SdrRegulatoryClause | null;
  findAllClauses(): SdrRegulatoryClause[];
  saveClause(clause: SdrRegulatoryClause): void;

  createSnapshot(): SdrRegulatoryRepoSnapshot;
  restoreSnapshot(snapshot: SdrRegulatoryRepoSnapshot): void;
}

export class InMemorySdrRegulatoryRepository implements SdrRegulatoryRepository {
  private readonly records = new Map<string, SdrRegulatoryRecord>();
  private readonly relationships = new Map<string, SdrRegulatoryRelationshipRecord>();
  private readonly clauses = new Map<string, SdrRegulatoryClause>();

  public findRecordById(recordId: string): SdrRegulatoryRecord | null {
    const found = this.records.get(recordId);
    return found ? clone(found) : null;
  }

  public findRecordByNumber(airportCode: string, documentNumber: string): SdrRegulatoryRecord | null {
    const num = documentNumber.trim().toUpperCase();
    for (const rec of this.records.values()) {
      if (rec.isLatestVersion && rec.airportCode === airportCode && rec.documentNumber.toUpperCase() === num) {
        return clone(rec);
      }
    }
    return null;
  }

  public findAllRecords(): SdrRegulatoryRecord[] {
    return Array.from(this.records.values()).map((r) => clone(r));
  }

  public findVersionGroup(versionGroupId: string): SdrRegulatoryRecord[] {
    return Array.from(this.records.values())
      .filter((r) => r.versionGroupId === versionGroupId)
      .sort((a, b) => a.version - b.version)
      .map((r) => clone(r));
  }

  public saveRecord(record: SdrRegulatoryRecord): void {
    this.records.set(record.recordId, clone(record));
  }

  public findAllRelationships(): SdrRegulatoryRelationshipRecord[] {
    return Array.from(this.relationships.values()).map((r) => clone(r));
  }

  public saveRelationship(rel: SdrRegulatoryRelationshipRecord): void {
    this.relationships.set(rel.relationshipId, clone(rel));
  }

  public findClauseById(clauseId: string): SdrRegulatoryClause | null {
    const found = this.clauses.get(clauseId);
    return found ? clone(found) : null;
  }

  public findAllClauses(): SdrRegulatoryClause[] {
    return Array.from(this.clauses.values()).map((c) => clone(c));
  }

  public saveClause(clause: SdrRegulatoryClause): void {
    this.clauses.set(clause.clauseId, clone(clause));
  }

  public createSnapshot(): SdrRegulatoryRepoSnapshot {
    const copy = <T>(m: Map<string, T>) => {
      const out = new Map<string, T>();
      for (const [k, v] of m.entries()) out.set(k, clone(v));
      return out;
    };
    return {
      records: copy(this.records),
      relationships: copy(this.relationships),
      clauses: copy(this.clauses),
    };
  }

  public restoreSnapshot(snapshot: SdrRegulatoryRepoSnapshot): void {
    const restore = <T>(t: Map<string, T>, s: Map<string, T>) => {
      t.clear();
      for (const [k, v] of s.entries()) t.set(k, clone(v));
    };
    restore(this.records, snapshot.records);
    restore(this.relationships, snapshot.relationships);
    restore(this.clauses, snapshot.clauses);
  }
}
