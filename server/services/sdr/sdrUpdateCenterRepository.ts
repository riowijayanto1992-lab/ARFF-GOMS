/**
 * ARFF CORE — CR-SDR-001 (SDR-02)
 * Isolated Regulatory Update Center Repository (In-Memory Adapter Only).
 *
 * Zero live Firestore mutations · Atomic snapshot/restore for audit-failure rollback.
 */
import type {
  SdrImpactAnalysisRecord,
  SdrOfficialRegulatorySource,
  SdrRegulatoryUpdateDigest,
  SdrRegulatoryUpdateRecord,
  SdrUpdateNotification,
  SdrVersionComparisonRecord,
} from '../../../shared/sdrRegulatoryUpdateCenter.ts';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface SdrUpdateCenterRepoSnapshot {
  sources: Map<string, SdrOfficialRegulatorySource>;
  updates: Map<string, SdrRegulatoryUpdateRecord>;
  comparisons: Map<string, SdrVersionComparisonRecord>;
  impacts: Map<string, SdrImpactAnalysisRecord>;
  notifications: Map<string, SdrUpdateNotification>;
  digests: Map<string, SdrRegulatoryUpdateDigest>;
}

export interface SdrUpdateCenterRepository {
  findSourceById(sourceId: string): SdrOfficialRegulatorySource | null;
  findAllSources(): SdrOfficialRegulatorySource[];
  saveSource(source: SdrOfficialRegulatorySource): void;

  findUpdateById(updateId: string): SdrRegulatoryUpdateRecord | null;
  findUpdateByDocNumber(airportCode: string, documentNumber: string): SdrRegulatoryUpdateRecord | null;
  findAllUpdates(): SdrRegulatoryUpdateRecord[];
  saveUpdate(update: SdrRegulatoryUpdateRecord): void;

  findComparisonById(comparisonId: string): SdrVersionComparisonRecord | null;
  findAllComparisons(): SdrVersionComparisonRecord[];
  saveComparison(cmp: SdrVersionComparisonRecord): void;

  findImpactById(impactAnalysisId: string): SdrImpactAnalysisRecord | null;
  findAllImpacts(): SdrImpactAnalysisRecord[];
  saveImpact(impact: SdrImpactAnalysisRecord): void;

  findNotificationById(notificationId: string): SdrUpdateNotification | null;
  findAllNotifications(): SdrUpdateNotification[];
  saveNotification(notification: SdrUpdateNotification): void;

  findAllDigests(): SdrRegulatoryUpdateDigest[];
  saveDigest(digest: SdrRegulatoryUpdateDigest): void;

  createSnapshot(): SdrUpdateCenterRepoSnapshot;
  restoreSnapshot(snapshot: SdrUpdateCenterRepoSnapshot): void;
}

export class InMemorySdrUpdateCenterRepository implements SdrUpdateCenterRepository {
  private readonly sources = new Map<string, SdrOfficialRegulatorySource>();
  private readonly updates = new Map<string, SdrRegulatoryUpdateRecord>();
  private readonly comparisons = new Map<string, SdrVersionComparisonRecord>();
  private readonly impacts = new Map<string, SdrImpactAnalysisRecord>();
  private readonly notifications = new Map<string, SdrUpdateNotification>();
  private readonly digests = new Map<string, SdrRegulatoryUpdateDigest>();

  public findSourceById(sourceId: string): SdrOfficialRegulatorySource | null {
    const found = this.sources.get(sourceId);
    return found ? clone(found) : null;
  }

  public findAllSources(): SdrOfficialRegulatorySource[] {
    return Array.from(this.sources.values()).map((s) => clone(s));
  }

  public saveSource(source: SdrOfficialRegulatorySource): void {
    this.sources.set(source.sourceId, clone(source));
  }

  public findUpdateById(updateId: string): SdrRegulatoryUpdateRecord | null {
    const found = this.updates.get(updateId);
    return found ? clone(found) : null;
  }

  public findUpdateByDocNumber(airportCode: string, documentNumber: string): SdrRegulatoryUpdateRecord | null {
    const num = documentNumber.trim().toUpperCase();
    for (const u of this.updates.values()) {
      if (u.airportCode === airportCode && u.documentNumber.toUpperCase() === num) {
        return clone(u);
      }
    }
    return null;
  }

  public findAllUpdates(): SdrRegulatoryUpdateRecord[] {
    return Array.from(this.updates.values()).map((u) => clone(u));
  }

  public saveUpdate(update: SdrRegulatoryUpdateRecord): void {
    this.updates.set(update.updateId, clone(update));
  }

  public findComparisonById(comparisonId: string): SdrVersionComparisonRecord | null {
    const found = this.comparisons.get(comparisonId);
    return found ? clone(found) : null;
  }

  public findAllComparisons(): SdrVersionComparisonRecord[] {
    return Array.from(this.comparisons.values()).map((c) => clone(c));
  }

  public saveComparison(cmp: SdrVersionComparisonRecord): void {
    this.comparisons.set(cmp.comparisonId, clone(cmp));
  }

  public findImpactById(impactAnalysisId: string): SdrImpactAnalysisRecord | null {
    const found = this.impacts.get(impactAnalysisId);
    return found ? clone(found) : null;
  }

  public findAllImpacts(): SdrImpactAnalysisRecord[] {
    return Array.from(this.impacts.values()).map((i) => clone(i));
  }

  public saveImpact(impact: SdrImpactAnalysisRecord): void {
    this.impacts.set(impact.impactAnalysisId, clone(impact));
  }

  public findNotificationById(notificationId: string): SdrUpdateNotification | null {
    const found = this.notifications.get(notificationId);
    return found ? clone(found) : null;
  }

  public findAllNotifications(): SdrUpdateNotification[] {
    return Array.from(this.notifications.values()).map((n) => clone(n));
  }

  public saveNotification(notification: SdrUpdateNotification): void {
    this.notifications.set(notification.notificationId, clone(notification));
  }

  public findAllDigests(): SdrRegulatoryUpdateDigest[] {
    return Array.from(this.digests.values()).map((d) => clone(d));
  }

  public saveDigest(digest: SdrRegulatoryUpdateDigest): void {
    this.digests.set(digest.digestId, clone(digest));
  }

  public createSnapshot(): SdrUpdateCenterRepoSnapshot {
    const copy = <T>(m: Map<string, T>) => {
      const out = new Map<string, T>();
      for (const [k, v] of m.entries()) out.set(k, clone(v));
      return out;
    };
    return {
      sources: copy(this.sources),
      updates: copy(this.updates),
      comparisons: copy(this.comparisons),
      impacts: copy(this.impacts),
      notifications: copy(this.notifications),
      digests: copy(this.digests),
    };
  }

  public restoreSnapshot(snapshot: SdrUpdateCenterRepoSnapshot): void {
    const restore = <T>(t: Map<string, T>, s: Map<string, T>) => {
      t.clear();
      for (const [k, v] of s.entries()) t.set(k, clone(v));
    };
    restore(this.sources, snapshot.sources);
    restore(this.updates, snapshot.updates);
    restore(this.comparisons, snapshot.comparisons);
    restore(this.impacts, snapshot.impacts);
    restore(this.notifications, snapshot.notifications);
    restore(this.digests, snapshot.digests);
  }
}
