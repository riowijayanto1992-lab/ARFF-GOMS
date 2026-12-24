import type { AuthenticatedPrincipal, SystemNotification } from '../../shared/types.ts';
import { hasPermission } from '../../shared/rbac.ts';
import type { MemoryStore } from '../store/memoryStore.ts';

/**
 * Notifikasi tata kelola berbasis status nyata sistem.
 * Tidak menampilkan insiden atau metrik operasional fiktif.
 */
export class NotificationService {
  private readonly store: MemoryStore;

  constructor(store: MemoryStore) {
    this.store = store;
  }

  public listForPrincipal(principal: AuthenticatedPrincipal): SystemNotification[] {
    const now = this.store.config.updatedAt;
    const notifications: SystemNotification[] = [];

    if (!this.store.config.malwareScanningEnabled && hasPermission(principal.permissions, 'documents.upload')) {
      notifications.push({
        id: 'notif-malware-gap',
        severity: 'info',
        title: 'Pemindaian Malware Belum Diaktifkan',
        message:
          'Unggahan dokumen divalidasi melalui ekstensi, tipe MIME, ukuran, dan tanda tangan biner. Pemindaian antivirus/malware belum tersedia pada Tahap 1.',
        timestamp: now,
        targetRoute: '/documents',
      });
    }

    if (hasPermission(principal.permissions, 'documents.read')) {
      let pendingDeletions = 0;
      for (const doc of this.store.documents.values()) {
        if (
          principal.airportScope.includes(doc.airportCode) &&
          doc.status === 'deletion_requested'
        ) {
          pendingDeletions += 1;
        }
      }
      if (pendingDeletions > 0) {
        notifications.push({
          id: 'notif-pending-deletions',
          severity: 'warning',
          title: `${pendingDeletions} Permintaan Penghapusan Dokumen Menunggu Keputusan`,
          message:
            'Buka Manajemen Dokumen untuk menyetujui (arsip) atau menolak (pulihkan ke Aktif) permintaan penghapusan.',
          timestamp: new Date().toISOString(),
          targetRoute: '/documents',
        });
      }
    }

    if (hasPermission(principal.permissions, 'users.read')) {
      let suspendedCount = 0;
      for (const user of this.store.users.values()) {
        if (
          user.airportScope.some((c) => principal.airportScope.includes(c)) &&
          user.accountStatus === 'suspended'
        ) {
          suspendedCount += 1;
        }
      }
      if (suspendedCount > 0) {
        notifications.push({
          id: 'notif-suspended-users',
          severity: 'info',
          title: `${suspendedCount} Akun Pengguna Berstatus Ditangguhkan`,
          message: 'Tinjau status akun dan riwayat audit pada halaman Manajemen Pengguna.',
          timestamp: new Date().toISOString(),
          targetRoute: '/users',
        });
      }
    }

    return notifications;
  }
}
