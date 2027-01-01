/**
 * ARFF CORE — STAGE 04 (CR-OPS-001 Increment 04)
 * Isolated Equipment & Extinguishing Agent Repository (In-Memory Adapter Only).
 *
 * Zero live Firestore mutations · Atomic snapshot/restore for audit-failure rollback.
 */
import type {
  OpsAgentBatchRecord,
  OpsAgentMovementTx,
  OpsEquipmentDefectQuarantine,
  OpsEquipmentRecord,
} from '../../../shared/opsEquipmentAgent.ts';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface OpsEquipmentAgentRepoSnapshot {
  equipment: Map<string, OpsEquipmentRecord>;
  batches: Map<string, OpsAgentBatchRecord>;
  movements: Map<string, OpsAgentMovementTx>;
  defects: Map<string, OpsEquipmentDefectQuarantine>;
}

export interface OpsEquipmentAgentRepository {
  findEquipmentById(recordId: string): OpsEquipmentRecord | null;
  findEquipmentByAssetTag(airportCode: string, assetTag: string): OpsEquipmentRecord | null;
  findAllEquipment(): OpsEquipmentRecord[];
  findEquipmentVersionGroup(versionGroupId: string): OpsEquipmentRecord[];
  saveEquipment(record: OpsEquipmentRecord): void;

  findBatchById(batchId: string): OpsAgentBatchRecord | null;
  findBatchByCode(airportCode: string, batchCode: string): OpsAgentBatchRecord | null;
  findAllBatches(): OpsAgentBatchRecord[];
  saveBatch(batch: OpsAgentBatchRecord): void;

  findMovementById(txId: string): OpsAgentMovementTx | null;
  findAllMovements(): OpsAgentMovementTx[];
  saveMovement(tx: OpsAgentMovementTx): void;

  findDefectById(defectId: string): OpsEquipmentDefectQuarantine | null;
  findAllDefects(): OpsEquipmentDefectQuarantine[];
  saveDefect(defect: OpsEquipmentDefectQuarantine): void;

  createSnapshot(): OpsEquipmentAgentRepoSnapshot;
  restoreSnapshot(snapshot: OpsEquipmentAgentRepoSnapshot): void;
}

export class InMemoryOpsEquipmentAgentRepository implements OpsEquipmentAgentRepository {
  private readonly equipment = new Map<string, OpsEquipmentRecord>();
  private readonly batches = new Map<string, OpsAgentBatchRecord>();
  private readonly movements = new Map<string, OpsAgentMovementTx>();
  private readonly defects = new Map<string, OpsEquipmentDefectQuarantine>();

  public findEquipmentById(recordId: string): OpsEquipmentRecord | null {
    const found = this.equipment.get(recordId);
    return found ? clone(found) : null;
  }

  public findEquipmentByAssetTag(airportCode: string, assetTag: string): OpsEquipmentRecord | null {
    const tag = assetTag.trim().toUpperCase();
    for (const r of this.equipment.values()) {
      if (r.isLatestVersion && r.airportCode === airportCode && r.assetTag.toUpperCase() === tag) {
        return clone(r);
      }
    }
    return null;
  }

  public findAllEquipment(): OpsEquipmentRecord[] {
    return Array.from(this.equipment.values()).map((r) => clone(r));
  }

  public findEquipmentVersionGroup(versionGroupId: string): OpsEquipmentRecord[] {
    return Array.from(this.equipment.values())
      .filter((r) => r.versionGroupId === versionGroupId)
      .sort((a, b) => a.version - b.version)
      .map((r) => clone(r));
  }

  public saveEquipment(record: OpsEquipmentRecord): void {
    this.equipment.set(record.recordId, clone(record));
  }

  public findBatchById(batchId: string): OpsAgentBatchRecord | null {
    const found = this.batches.get(batchId);
    return found ? clone(found) : null;
  }

  public findBatchByCode(airportCode: string, batchCode: string): OpsAgentBatchRecord | null {
    const code = batchCode.trim().toUpperCase();
    for (const b of this.batches.values()) {
      if (b.airportCode === airportCode && b.batchCode.toUpperCase() === code) {
        return clone(b);
      }
    }
    return null;
  }

  public findAllBatches(): OpsAgentBatchRecord[] {
    return Array.from(this.batches.values()).map((b) => clone(b));
  }

  public saveBatch(batch: OpsAgentBatchRecord): void {
    this.batches.set(batch.batchId, clone(batch));
  }

  public findMovementById(txId: string): OpsAgentMovementTx | null {
    const found = this.movements.get(txId);
    return found ? clone(found) : null;
  }

  public findAllMovements(): OpsAgentMovementTx[] {
    return Array.from(this.movements.values()).map((m) => clone(m));
  }

  public saveMovement(tx: OpsAgentMovementTx): void {
    this.movements.set(tx.txId, clone(tx));
  }

  public findDefectById(defectId: string): OpsEquipmentDefectQuarantine | null {
    const found = this.defects.get(defectId);
    return found ? clone(found) : null;
  }

  public findAllDefects(): OpsEquipmentDefectQuarantine[] {
    return Array.from(this.defects.values()).map((d) => clone(d));
  }

  public saveDefect(defect: OpsEquipmentDefectQuarantine): void {
    this.defects.set(defect.defectId, clone(defect));
  }

  public createSnapshot(): OpsEquipmentAgentRepoSnapshot {
    const copy = <T>(m: Map<string, T>) => {
      const out = new Map<string, T>();
      for (const [k, v] of m.entries()) out.set(k, clone(v));
      return out;
    };
    return {
      equipment: copy(this.equipment),
      batches: copy(this.batches),
      movements: copy(this.movements),
      defects: copy(this.defects),
    };
  }

  public restoreSnapshot(snapshot: OpsEquipmentAgentRepoSnapshot): void {
    const restore = <T>(t: Map<string, T>, s: Map<string, T>) => {
      t.clear();
      for (const [k, v] of s.entries()) t.set(k, clone(v));
    };
    restore(this.equipment, snapshot.equipment);
    restore(this.batches, snapshot.batches);
    restore(this.movements, snapshot.movements);
    restore(this.defects, snapshot.defects);
  }
}
