import crypto from 'node:crypto';
import type { AuthenticatedPrincipal } from '../../shared/types.ts';
import type {
  AnalysisStatus,
  ChangeType,
  RegulatoryAnalysis,
  RegulatoryChangeItem,
} from '../../shared/knowledgeTypes.ts';
import type { MemoryStore } from '../store/memoryStore.ts';
import { AppError } from '../security/sanitize.ts';
import type { AuditService } from './auditService.ts';
import { resolveRegulatoryFiveDimensions, validateMalwareScanRecordForVersion } from '../../shared/documentLifecycle.ts';
import { isConfidentialRestricted } from '../../shared/documentTaxonomy.ts';
import { sha256Hex } from './knowledgeEligibility.ts';

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
}

interface ParsedProvision {
  key: string;
  label: string;
  text: string;
}

function parseProvisions(rawText: string): ParsedProvision[] {
  const blocks = rawText
    .split(/\n(?=(?:Pasal|Article|BAB|Section)\s+[0-9A-Z.\-]+)/i)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block, idx) => {
    const header = block.match(/^((?:Pasal|Article|BAB|Section)\s+[0-9A-Z.\-]+[^\n]*)/im);
    const label = header ? header[1].trim().slice(0, 80) : `Bagian ${idx + 1}`;
    const key = label.toLowerCase().replace(/\s+/g, ' ');
    return { key, label, text: block };
  });
}

function normalizeBody(text: string): string {
  const lines = text.split('\n');
  const body = lines.length > 1 ? lines.slice(1).join(' ') : text;
  return body.toLowerCase().replace(/\s+/g, ' ').trim();
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

export class ComparisonService {
  private readonly store: MemoryStore;
  private readonly audit: AuditService;

  constructor(store: MemoryStore, audit: AuditService) {
    this.store = store;
    this.audit = audit;
  }

  public compare(
    actor: AuthenticatedPrincipal,
    input: {
      previousDocumentId: string;
      previousVersionId?: string;
      newDocumentId: string;
      newVersionId?: string;
      scopeNote?: string;
    },
    correlationId: string
  ): { analysis: RegulatoryAnalysis; items: RegulatoryChangeItem[] } {
    const prevDoc = this.store.regulatoryDocuments.get(input.previousDocumentId);
    const newDoc = this.store.regulatoryDocuments.get(input.newDocumentId);
    if (!prevDoc || !newDoc) {
      throw new AppError(404, 'REGULATORY_NOT_FOUND', 'Dokumen pembanding tidak ditemukan.');
    }
    if (!actor.airportScope.includes(prevDoc.airportCode) || !actor.airportScope.includes(newDoc.airportCode)) {
      throw new AppError(403, 'AIRPORT_SCOPE_DENIED', 'Dokumen berada di luar ruang lingkup bandara Anda.');
    }
    const prevRestricted = Boolean(prevDoc.isRestricted) || isConfidentialRestricted(prevDoc.confidentialityLevel);
    const newRestricted = Boolean(newDoc.isRestricted) || isConfidentialRestricted(newDoc.confidentialityLevel);
    if ((prevRestricted || newRestricted) && !actor.permissions.includes('documents.update')) {
      throw new AppError(403, 'DOCUMENT_RESTRICTED', 'Anda tidak memiliki akses ke dokumen regulasi terbatas ini.');
    }

    const prevVersions = this.store.regulatoryVersions.get(prevDoc.documentId) ?? [];
    const newVersions = this.store.regulatoryVersions.get(newDoc.documentId) ?? [];
    const prevVer = input.previousVersionId
      ? prevVersions.find((v) => v.versionId === input.previousVersionId)
      : prevVersions.find((v) => v.versionId === prevDoc.currentVersionId);
    const newVer = input.newVersionId
      ? newVersions.find((v) => v.versionId === input.newVersionId)
      : newVersions.find((v) => v.versionId === newDoc.currentVersionId);

    if (!prevVer || !newVer) {
      throw new AppError(404, 'VERSION_NOT_FOUND', 'Versi dokumen yang dibandingkan tidak ditemukan.');
    }

    for (const [doc, ver] of [
      [prevDoc, prevVer],
      [newDoc, newVer],
    ] as const) {
      const dims = resolveRegulatoryFiveDimensions(doc);
      const secStatus = ver.fileSecurityStatus ?? dims.fileSecurityStatus;
      const scanRec = ver.scanRecord ?? doc.scanRecord;
      const scanValid = validateMalwareScanRecordForVersion(
        scanRec,
        doc.documentId,
        ver.versionId,
        ver.sha256Checksum
      );
      if (secStatus !== 'CLEAN' || !scanValid.valid) {
        this.audit.recordSafe({
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          airportCode: 'CGK',
          action: 'knowledge.eligibility_rejected',
          resourceType: 'regulatory_document',
          resourceId: doc.documentId,
          result: 'DENIED',
          correlationId,
          metadata: { context: 'comparison', versionId: ver.versionId, fileSecurityStatus: secStatus, reason: scanValid.reason },
        });
        throw new AppError(
          403,
          'DOCUMENT_QUARANTINED',
          `Dokumen ${doc.documentNumber} belum lulus pemeriksaan keamanan sehingga tidak dapat dibandingkan.`
        );
      }
      if (ver.sha256Checksum && sha256Hex(ver.contentText) !== ver.sha256Checksum) {
        this.audit.recordSafe({
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          airportCode: 'CGK',
          action: 'document.checksum_mismatch',
          resourceType: 'regulatory_document',
          resourceId: doc.documentId,
          result: 'DENIED',
          correlationId,
          metadata: { context: 'comparison', versionId: ver.versionId },
        });
        throw new AppError(
          409,
          'CHECKSUM_MISMATCH',
          `Checksum SHA-256 dokumen ${doc.documentNumber} tidak sesuai.`
        );
      }
    }

    const prevProvisions = parseProvisions(prevVer.contentText);
    const newProvisions = parseProvisions(newVer.contentText);
    const prevMap = new Map(prevProvisions.map((p) => [p.key, p]));
    const newMap = new Map(newProvisions.map((p) => [p.key, p]));
    const newByBody = new Map(newProvisions.map((p) => [normalizeBody(p.text), p]));

    const analysisId = makeId('cmp');
    const items: RegulatoryChangeItem[] = [];
    const summaryCounts: Record<ChangeType, number> = {
      ADDED: 0,
      MODIFIED: 0,
      DELETED: 0,
      RETAINED: 0,
      RELOCATED: 0,
      UNCLEAR: 0,
    };

    const matchedNewKeys = new Set<string>();

    for (const prevP of prevProvisions) {
      const sameKey = newMap.get(prevP.key);
      if (sameKey) {
        matchedNewKeys.add(sameKey.key);
        const unchanged = normalize(prevP.text) === normalize(sameKey.text);
        const changeType: ChangeType = unchanged ? 'RETAINED' : 'MODIFIED';
        summaryCounts[changeType] += 1;
        items.push({
          changeId: makeId('chg'),
          analysisId,
          subject: prevP.label,
          previousProvision: prevP.text,
          newProvision: sameKey.text,
          changeType,
          previousCitation: `${prevDoc.documentNumber} v${prevVer.versionNumber} · ${prevP.label}`,
          newCitation: `${newDoc.documentNumber} v${newVer.versionNumber} · ${sameKey.label}`,
          aiAnalysis: unchanged
            ? 'Ketentuan teks teridentifikasi identik pada kedua versi.'
            : 'Perubahan substansi/redaksi teks terdeteksi. Diperlukan tinjauan dampak teknis oleh petugas berwenang.',
          operationalImpact: unchanged ? 'Tidak ada perubahan operasional langsung.' : 'Perlu verifikasi kesesuaian SOP & kesiapan operasional.',
          recommendedAction: unchanged ? 'Pertahankan kepatuhan.' : 'Tinjau dan perbarui SOP terkait bila perubahan berdampak.',
          validationStatus: 'PENDING',
          reviewerUid: null,
          reviewerName: null,
        });
      } else {
        const relocatedBody = normalizeBody(prevP.text);
        const relocated = relocatedBody ? newByBody.get(relocatedBody) : undefined;
        if (relocated && !matchedNewKeys.has(relocated.key)) {
          matchedNewKeys.add(relocated.key);
          summaryCounts.RELOCATED += 1;
          items.push({
            changeId: makeId('chg'),
            analysisId,
            subject: `${prevP.label} → ${relocated.label}`,
            previousProvision: prevP.text,
            newProvision: relocated.text,
            changeType: 'RELOCATED',
            previousCitation: `${prevDoc.documentNumber} v${prevVer.versionNumber} · ${prevP.label}`,
            newCitation: `${newDoc.documentNumber} v${newVer.versionNumber} · ${relocated.label}`,
            aiAnalysis: 'Teks identik ditemukan pada lokasi pasal/bagian berbeda.',
            operationalImpact: 'Dampak penomoran referensi saja; tinjau ulang rujukan pada SOP.',
            recommendedAction: 'Perbarui rujukan pasal pada SOP internal jika diperlukan.',
            validationStatus: 'PENDING',
            reviewerUid: null,
            reviewerName: null,
          });
        } else {
          summaryCounts.DELETED += 1;
          items.push({
            changeId: makeId('chg'),
            analysisId,
            subject: prevP.label,
            previousProvision: prevP.text,
            newProvision: '(Tidak ditemukan pada versi baru)',
            changeType: 'DELETED',
            previousCitation: `${prevDoc.documentNumber} v${prevVer.versionNumber} · ${prevP.label}`,
            newCitation: '(Perlu verifikasi ketentuan peralihan)',
            aiAnalysis:
              'Ketentuan tidak ditemukan pada dokumen baru. Dilarang menyimpulkan pencabutan tanpa memeriksa ketentuan peralihan dan amandemen parsial.',
            operationalImpact: 'Belum dapat ditentukan secara hukum sampai diverifikasi reviewer.',
            recommendedAction: 'Lakukan verifikasi hukum terhadap ketentuan peralihan dokumen baru.',
            validationStatus: 'PENDING',
            reviewerUid: null,
            reviewerName: null,
          });
        }
      }
    }

    for (const newP of newProvisions) {
      if (matchedNewKeys.has(newP.key)) continue;
      summaryCounts.ADDED += 1;
      items.push({
        changeId: makeId('chg'),
        analysisId,
        subject: newP.label,
        previousProvision: '(Tidak ada pada versi sebelumnya)',
        newProvision: newP.text,
        changeType: 'ADDED',
        previousCitation: '-',
        newCitation: `${newDoc.documentNumber} v${newVer.versionNumber} · ${newP.label}`,
        aiAnalysis: 'Ketentuan baru teridentifikasi pada dokumen pembanding.',
        operationalImpact: 'Berpotensi menambah kewajiban atau penyesuaian prosedur operasional.',
        recommendedAction: 'Analisis kesesuaian kesiapan personel, armada, dan SOP.',
        validationStatus: 'PENDING',
        reviewerUid: null,
        reviewerName: null,
      });
    }

    if (items.length === 0) {
      summaryCounts.UNCLEAR += 1;
      items.push({
        changeId: makeId('chg'),
        analysisId,
        subject: 'Pemetaan Struktural',
        previousProvision: prevVer.contentText.slice(0, 300),
        newProvision: newVer.contentText.slice(0, 300),
        changeType: 'UNCLEAR',
        previousCitation: `${prevDoc.documentNumber} v${prevVer.versionNumber}`,
        newCitation: `${newDoc.documentNumber} v${newVer.versionNumber}`,
        aiAnalysis: 'Struktur pasal/bagian tidak cukup jelas untuk dibandingkan otomatis.',
        operationalImpact: 'Memerlukan peninjauan manual penuh.',
        recommendedAction: 'Lakukan perbandingan manual oleh analis regulasi.',
        validationStatus: 'PENDING',
        reviewerUid: null,
        reviewerName: null,
      });
    }

    const now = new Date().toISOString();
    const analysis: RegulatoryAnalysis = {
      analysisId,
      airportCode: 'CGK',
      previousDocumentId: prevDoc.documentId,
      previousVersionId: prevVer.versionId,
      previousLabel: `${prevDoc.documentNumber} (v${prevVer.versionNumber})`,
      newDocumentId: newDoc.documentId,
      newVersionId: newVer.versionId,
      newLabel: `${newDoc.documentNumber} (v${newVer.versionNumber})`,
      scopeNote: input.scopeNote?.trim() || 'Perbandingan menyeluruh antar versi.',
      status: 'DRAFT_ANALYSIS',
      transitionDisclaimer:
        'Tidak ditemukannya suatu ketentuan tidak otomatis berarti pencabutan. Wajib tinjau ketentuan peralihan, amandemen parsial, dan tanggal berlaku efektif.',
      summaryCounts,
      createdByUid: actor.uid,
      createdByName: actor.displayName,
      reviewerUid: null,
      reviewerName: null,
      reviewerRole: null,
      reviewDecision: null,
      reviewComment: null,
      reviewedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    this.store.regulatoryAnalyses.set(analysisId, analysis);
    this.store.regulatoryChangeItems.set(analysisId, items);
    this.store.persistence?.saveRegulatoryAnalysis(analysis);
    for (const item of items) {
      this.store.persistence?.saveRegulatoryChangeItem(item);
    }

    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: 'CGK',
      action: 'comparison.create',
      resourceType: 'regulatory_analysis',
      resourceId: analysisId,
      result: 'SUCCESS',
      correlationId,
      afterSnapshot: { previousLabel: analysis.previousLabel, newLabel: analysis.newLabel, summaryCounts },
    });

    return { analysis: { ...analysis }, items: items.map((i) => ({ ...i })) };
  }

  private referencesRestrictedDoc(analysis: RegulatoryAnalysis): boolean {
    const prevDoc = this.store.regulatoryDocuments.get(analysis.previousDocumentId);
    const newDoc = this.store.regulatoryDocuments.get(analysis.newDocumentId);
    return Boolean(
      prevDoc?.isRestricted ||
        newDoc?.isRestricted ||
        isConfidentialRestricted(prevDoc?.confidentialityLevel) ||
        isConfidentialRestricted(newDoc?.confidentialityLevel)
    );
  }

  public listAnalyses(principal: AuthenticatedPrincipal): RegulatoryAnalysis[] {
    const allowed = new Set(principal.airportScope);
    const canSeeRestricted = principal.permissions.includes('documents.update');
    return Array.from(this.store.regulatoryAnalyses.values())
      .filter((a) => allowed.has(a.airportCode) && (canSeeRestricted || !this.referencesRestrictedDoc(a)))
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
      .map((a) => ({ ...a }));
  }

  public getAnalysis(
    principal: AuthenticatedPrincipal,
    analysisId: string
  ): { analysis: RegulatoryAnalysis; items: RegulatoryChangeItem[] } {
    const analysis = this.store.regulatoryAnalyses.get(analysisId);
    if (!analysis || !principal.airportScope.includes(analysis.airportCode)) {
      throw new AppError(404, 'ANALYSIS_NOT_FOUND', 'Hasil perbandingan regulasi tidak ditemukan.');
    }
    if (this.referencesRestrictedDoc(analysis) && !principal.permissions.includes('documents.update')) {
      throw new AppError(403, 'DOCUMENT_RESTRICTED', 'Anda tidak memiliki akses ke hasil analisis dokumen terbatas ini.');
    }
    return {
      analysis: { ...analysis },
      items: (this.store.regulatoryChangeItems.get(analysisId) ?? []).map((i) => ({ ...i })),
    };
  }

  public review(
    actor: AuthenticatedPrincipal,
    analysisId: string,
    decision: 'SUBMITTED_FOR_REVIEW' | 'VALIDATED' | 'RETURNED_FOR_REVISION' | 'REJECTED',
    comment: string,
    correlationId: string
  ): RegulatoryAnalysis {
    const analysis = this.store.regulatoryAnalyses.get(analysisId);
    if (!analysis || !actor.airportScope.includes(analysis.airportCode)) {
      throw new AppError(404, 'ANALYSIS_NOT_FOUND', 'Hasil perbandingan tidak ditemukan.');
    }
    if (this.referencesRestrictedDoc(analysis) && !actor.permissions.includes('documents.update')) {
      throw new AppError(
        403,
        'DOCUMENT_RESTRICTED',
        'Anda tidak memiliki akses untuk meninjau hasil analisis dokumen terbatas ini.'
      );
    }
    const prev: AnalysisStatus = analysis.status;
    if (decision === 'SUBMITTED_FOR_REVIEW' && !['DRAFT_ANALYSIS', 'RETURNED_FOR_REVISION'].includes(prev)) {
      throw new AppError(409, 'INVALID_STATE_TRANSITION', `Analisis berstatus ${prev} tidak dapat diajukan ulang.`);
    }
    if (decision !== 'SUBMITTED_FOR_REVIEW') {
      if (prev !== 'SUBMITTED_FOR_REVIEW') {
        throw new AppError(
          409,
          'INVALID_STATE_TRANSITION',
          `Analisis harus berstatus SUBMITTED_FOR_REVIEW sebelum ditinjau (saat ini: ${prev}).`
        );
      }
      if (analysis.createdByUid === actor.uid) {
        throw new AppError(
          403,
          'SELF_APPROVAL_FORBIDDEN',
          'Pembuat analisis tidak diperbolehkan memvalidasi atau menolak analisisnya sendiri.'
        );
      }
    }
    const now = new Date().toISOString();
    analysis.status = decision;
    if (decision !== 'SUBMITTED_FOR_REVIEW') {
      analysis.reviewerUid = actor.uid;
      analysis.reviewerName = actor.displayName;
      analysis.reviewerRole = actor.role;
      analysis.reviewDecision = decision;
      analysis.reviewComment = comment.trim();
      analysis.reviewedAt = now;
      const items = this.store.regulatoryChangeItems.get(analysisId) ?? [];
      for (const item of items) {
        if (decision === 'VALIDATED') {
          item.validationStatus = 'VALIDATED';
          item.reviewerUid = actor.uid;
          item.reviewerName = actor.displayName;
          this.store.persistence?.saveRegulatoryChangeItem(item);
        } else if (decision === 'REJECTED') {
          item.validationStatus = 'REJECTED';
          item.reviewerUid = actor.uid;
          item.reviewerName = actor.displayName;
          this.store.persistence?.saveRegulatoryChangeItem(item);
        }
      }
    }
    analysis.updatedAt = now;
    this.store.persistence?.saveRegulatoryAnalysis(analysis);

    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: 'CGK',
      action: 'comparison.review',
      resourceType: 'regulatory_analysis',
      resourceId: analysisId,
      result: 'SUCCESS',
      correlationId,
      beforeSnapshot: { status: prev },
      afterSnapshot: { status: analysis.status, comment: comment.trim() },
    });
    return { ...analysis };
  }
}
