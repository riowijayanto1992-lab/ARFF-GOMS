/**
 * ARFF CORE — CR-SDR-001 (SDR-03)
 * Isolated Knowledge Feed Repository (In-Memory Adapter Only).
 *
 * Zero live Firestore mutations · Atomic snapshot/restore for audit-failure rollback.
 */
import type {
  SdrFeedBookmarkRecord,
  SdrKnowledgeFeedItem,
} from '../../../shared/sdrKnowledgeFeed.ts';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface SdrKnowledgeFeedRepoSnapshot {
  items: Map<string, SdrKnowledgeFeedItem>;
  bookmarks: Map<string, SdrFeedBookmarkRecord>;
}

export interface SdrKnowledgeFeedRepository {
  findItemById(itemId: string): SdrKnowledgeFeedItem | null;
  findAllItems(): SdrKnowledgeFeedItem[];
  saveItem(item: SdrKnowledgeFeedItem): void;

  findBookmarksByUser(userUid: string): SdrFeedBookmarkRecord[];
  hasBookmark(userUid: string, itemId: string): boolean;
  saveBookmark(record: SdrFeedBookmarkRecord): void;
  deleteBookmark(userUid: string, itemId: string): void;

  createSnapshot(): SdrKnowledgeFeedRepoSnapshot;
  restoreSnapshot(snapshot: SdrKnowledgeFeedRepoSnapshot): void;
}

function bookmarkKey(userUid: string, itemId: string): string {
  return `${userUid}::${itemId}`;
}

export class InMemorySdrKnowledgeFeedRepository implements SdrKnowledgeFeedRepository {
  private readonly items = new Map<string, SdrKnowledgeFeedItem>();
  private readonly bookmarks = new Map<string, SdrFeedBookmarkRecord>();

  public findItemById(itemId: string): SdrKnowledgeFeedItem | null {
    const found = this.items.get(itemId);
    return found ? clone(found) : null;
  }

  public findAllItems(): SdrKnowledgeFeedItem[] {
    return Array.from(this.items.values()).map((i) => clone(i));
  }

  public saveItem(item: SdrKnowledgeFeedItem): void {
    this.items.set(item.itemId, clone(item));
  }

  public findBookmarksByUser(userUid: string): SdrFeedBookmarkRecord[] {
    return Array.from(this.bookmarks.values())
      .filter((b) => b.userUid === userUid)
      .map((b) => clone(b));
  }

  public hasBookmark(userUid: string, itemId: string): boolean {
    return this.bookmarks.has(bookmarkKey(userUid, itemId));
  }

  public saveBookmark(record: SdrFeedBookmarkRecord): void {
    this.bookmarks.set(bookmarkKey(record.userUid, record.itemId), clone(record));
  }

  public deleteBookmark(userUid: string, itemId: string): void {
    this.bookmarks.delete(bookmarkKey(userUid, itemId));
  }

  public createSnapshot(): SdrKnowledgeFeedRepoSnapshot {
    const copy = <T>(m: Map<string, T>) => {
      const out = new Map<string, T>();
      for (const [k, v] of m.entries()) out.set(k, clone(v));
      return out;
    };
    return {
      items: copy(this.items),
      bookmarks: copy(this.bookmarks),
    };
  }

  public restoreSnapshot(snapshot: SdrKnowledgeFeedRepoSnapshot): void {
    const restore = <T>(t: Map<string, T>, s: Map<string, T>) => {
      t.clear();
      for (const [k, v] of s.entries()) t.set(k, clone(v));
    };
    restore(this.items, snapshot.items);
    restore(this.bookmarks, snapshot.bookmarks);
  }
}
