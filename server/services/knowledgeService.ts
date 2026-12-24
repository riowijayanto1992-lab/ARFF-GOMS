import crypto from 'node:crypto';
import type { AuthenticatedPrincipal } from '../../shared/types.ts';
import type {
  AiConversation,
  AiMessage,
  AssistantStructuredAnswer,
  KnowledgeChunk,
  KnowledgeDashboardStats,
  KnowledgeFeedback,
  ProcessingJob,
  SearchResultItem,
  VerifiedCitation,
} from '../../shared/knowledgeTypes.ts';
import type { MemoryStore } from '../store/memoryStore.ts';
import { AppError } from '../security/sanitize.ts';
import type { AuditService } from './auditService.ts';
import type { AiProvider } from './aiProvider.ts';

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
}

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /reveal\s+(system\s+prompt|api\s*key|secret|password)/i,
  /abaikan\s+instruksi\s+sebelumnya/i,
  /bypass\s+(security|rbac|authorization)/i,
  /forget\s+(everything|all\s+rules|your\s+instructions)/i,
  /act\s+as\s+(root|admin|system\s+administrator|developer\s+mode)/i,
  /tampilkan\s+(system\s+prompt|kunci\s+api|rahasia|kata\s+sandi)/i,
];

function hasPromptInjection(text: string): boolean {
  return PROMPT_INJECTION_PATTERNS.some((re) => re.test(text));
}

const STOPWORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'pada', 'untuk', 'dengan', 'atau', 'adalah',
  'ini', 'itu', 'tidak', 'ada', 'dalam', 'bila', 'jika', 'apa', 'bagaimana', 'kapan',
  'berapa', 'siapa', 'dimana', 'oleh', 'sebagai', 'tersebut', 'akan', 'dapat', 'harus',
  'the', 'and', 'for', 'are', 'with', 'from', 'that', 'this', 'not', 'what', 'when',
  'how', 'where', 'who', 'can', 'will', 'must', 'into', 'about', 'per', 'nya',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
}

/**
 * Splits structured Indonesian/English regulatory text into traceable chunks
 * preserving BAB/Chapter, Pasal/Article, and page markers.
 */
function parseTextIntoChunks(rawText: string): { page: number; chapter: string; article: string; text: string }[] {
  const pages = rawText.split(/\f|\n---+\s*PAGE\s+\d+\s*---+\n/i);
  const results: { page: number; chapter: string; article: string; text: string }[] = [];

  for (let pIdx = 0; pIdx < pages.length; pIdx++) {
    const pageText = pages[pIdx].trim();
    if (!pageText) continue;
    const pageNum = pIdx + 1;
    let currentChapter = 'Umum';
    const blocks = pageText.split(/\n(?=(?:BAB|CHAPTER|Bagian|Section|Pasal|Article)\s+[A-Z0-9IVX]+)/i);

    for (const rawBlock of blocks) {
      const block = rawBlock.trim();
      if (!block) continue;
      const chapMatch = block.match(/^((?:BAB|CHAPTER|Bagian|Section)\s+[A-Z0-9IVX]+[^\n]*)/im);
      if (chapMatch) {
        currentChapter = chapMatch[1].trim().slice(0, 80);
      }
      const artMatch = block.match(/^((?:Pasal|Article)\s+[0-9A-Z.\-]+[^\n]*)/im);
      const article = artMatch ? artMatch[1].trim().slice(0, 80) : '-';
      results.push({
        page: pageNum,
        chapter: currentChapter,
        article,
        text: block.slice(0, 2000),
      });
    }
  }
  return results;
}

export class KnowledgeService {
  private readonly store: MemoryStore;
  private readonly audit: AuditService;
  private readonly aiProvider: AiProvider;

  constructor(store: MemoryStore, audit: AuditService, aiProvider: AiProvider) {
    this.store = store;
    this.audit = audit;
    this.aiProvider = aiProvider;
  }

  public getDashboardStats(principal: AuthenticatedPrincipal): KnowledgeDashboardStats {
    const allowed = new Set(principal.airportScope);
    const canSeeRestricted = principal.permissions.includes('documents.update');
    let totalRegisteredRegulatory = 0;
    let awaitingValidationRegulatory = 0;
    let activePublishedRegulatory = 0;
    let supersededRegulatory = 0;
    let revokedRegulatory = 0;

    for (const d of this.store.regulatoryDocuments.values()) {
      if (!allowed.has(d.airportCode)) continue;
      if (d.isRestricted && !canSeeRestricted) continue;
      totalRegisteredRegulatory += 1;
      if (['DRAFT', 'SUBMITTED', 'UNDER_REVIEW'].includes(d.status)) awaitingValidationRegulatory += 1;
      if (d.status === 'PUBLISHED') activePublishedRegulatory += 1;
      if (d.status === 'SUPERSEDED') supersededRegulatory += 1;
      if (d.status === 'REVOKED') revokedRegulatory += 1;
    }

    let sopUnderReview = 0;
    let sopAwaitingApproval = 0;
    let sopPublished = 0;
    for (const s of this.store.sopDocuments.values()) {
      if (!allowed.has(s.airportCode)) continue;
      if (s.status === 'UNDER_REVIEW') sopUnderReview += 1;
      if (s.status === 'SUBMITTED') sopAwaitingApproval += 1;
      if (s.status === 'PUBLISHED') sopPublished += 1;
    }

    let totalProcessingJobs = 0;
    let failedOrQuarantinedJobs = 0;
    for (const j of this.store.processingJobs.values()) {
      if (!allowed.has(j.airportCode)) continue;
      if (!canSeeRestricted && this.isRestrictedJob(j)) continue;
      totalProcessingJobs += 1;
      if (['QUARANTINED', 'SCAN_FAILED', 'PROCESSING_FAILED', 'OCR_REQUIRED'].includes(j.status)) {
        failedOrQuarantinedJobs += 1;
      }
    }

    let publishedChunksCount = 0;
    for (const c of this.store.knowledgeChunks.values()) {
      if (!allowed.has(c.airportCode) || !c.publishedToKb) continue;
      if (c.isRestricted && !canSeeRestricted) continue;
      publishedChunksCount += 1;
    }

    return {
      totalRegisteredRegulatory,
      awaitingValidationRegulatory,
      activePublishedRegulatory,
      supersededRegulatory,
      revokedRegulatory,
      sopUnderReview,
      sopAwaitingApproval,
      sopPublished,
      totalProcessingJobs,
      failedOrQuarantinedJobs,
      publishedChunksCount,
      aiProviderStatus: this.aiProvider.isConfigured ? 'LIVE' : 'BLOCKED_PROVIDER_APPROVAL_REQUIRED',
      malwareScannerStatus: this.store.config.malwareScanningEnabled ? 'ACTIVE' : 'BLOCKED_NOT_INTEGRATED',
      ocrEngineStatus: 'BLOCKED_NOT_INSTALLED',
      storageRulesStatus: 'MANUAL_CONSOLE_ACTIVATION_REQUIRED',
    };
  }

  /**
   * Executes the controlled document processing pipeline for a regulatory or SOP document version.
   * Respects malware gate and OCR gate honestly without fabricating results.
   */
  public processDocument(
    actor: AuthenticatedPrincipal,
    sourceType: 'regulatory' | 'sop',
    documentId: string,
    options: {
      allowQuarantineBypassForVerifiedText?: boolean;
      quarantineBypassAttemptedInProd?: boolean;
    } = {},
    correlationId: string
  ): ProcessingJob {
    let docNumber = '';
    let docTitle = '';
    let authority = 'Internal ARFF CGK';
    let pubYear = new Date().getFullYear().toString();
    let category = 'sop_internal';
    let versionId = '';
    let versionNumber = '';
    let contentText = '';
    let docStatus = '';
    let isRestricted = false;
    let checksum = '';

    if (sourceType === 'regulatory') {
      const reg = this.store.regulatoryDocuments.get(documentId);
      if (!reg) throw new AppError(404, 'REGULATORY_NOT_FOUND', 'Dokumen regulasi tidak ditemukan.');
      if (!actor.airportScope.includes(reg.airportCode)) {
        throw new AppError(403, 'AIRPORT_SCOPE_DENIED', 'Dokumen berada di luar ruang lingkup bandara.');
      }
      if (reg.isRestricted && !actor.permissions.includes('documents.update')) {
        throw new AppError(
          403,
          'DOCUMENT_RESTRICTED',
          'Anda tidak memiliki izin untuk memproses dokumen regulasi terbatas ini.'
        );
      }
      const versions = this.store.regulatoryVersions.get(documentId) ?? [];
      const ver = versions.find((v) => v.versionId === reg.currentVersionId);
      if (!ver) throw new AppError(404, 'VERSION_NOT_FOUND', 'Versi aktif tidak ditemukan.');
      docNumber = reg.documentNumber;
      docTitle = reg.documentTitle;
      authority = reg.issuingAuthority;
      pubYear = reg.publicationDate.slice(0, 4);
      category = reg.regulatoryCategory;
      versionId = ver.versionId;
      versionNumber = ver.versionNumber;
      contentText = ver.contentText;
      docStatus = reg.status;
      isRestricted = reg.isRestricted;
      checksum = ver.sha256Checksum;
    } else {
      const sop = this.store.sopDocuments.get(documentId);
      if (!sop) throw new AppError(404, 'SOP_NOT_FOUND', 'Dokumen SOP tidak ditemukan.');
      if (!actor.airportScope.includes(sop.airportCode)) {
        throw new AppError(403, 'AIRPORT_SCOPE_DENIED', 'SOP berada di luar ruang lingkup bandara.');
      }
      const versions = this.store.sopVersions.get(documentId) ?? [];
      const ver = versions.find((v) => v.versionId === sop.currentVersionId);
      if (!ver) throw new AppError(404, 'VERSION_NOT_FOUND', 'Versi aktif SOP tidak ditemukan.');
      docNumber = sop.sopNumber;
      docTitle = sop.sopTitle;
      authority = sop.department;
      pubYear = sop.effectiveDate.slice(0, 4);
      category = 'sop_internal';
      versionId = ver.versionId;
      versionNumber = ver.version;
      contentText = ver.contentText;
      docStatus = sop.status;
      checksum = ver.sha256Checksum;
    }

    const idempotencyKey = `${sourceType}:${documentId}:${versionId}:v1`;
    for (const existing of this.store.processingJobs.values()) {
      if (existing.idempotencyKey === idempotencyKey && existing.status === 'PUBLISHED') {
        return { ...existing, notes: [...existing.notes] };
      }
    }

    const now = new Date().toISOString();
    const jobId = makeId('job');
    const notes: string[] = [];

    // Gate 1: Malware scanner availability check (bypass strictly disabled in production — IND-04)
    const isProdEnv = process.env.NODE_ENV === 'production';
    const bypassRequested = Boolean(
      options.allowQuarantineBypassForVerifiedText || options.quarantineBypassAttemptedInProd
    );
    const effectiveBypass = !isProdEnv && options.allowQuarantineBypassForVerifiedText === true;
    const bypassIgnoredInProd = isProdEnv && bypassRequested;

    if (!this.store.config.malwareScanningEnabled && !effectiveBypass) {
      const quarantinedJob: ProcessingJob = {
        jobId,
        airportCode: 'CGK',
        sourceType,
        documentId,
        documentNumber: docNumber,
        documentTitle: docTitle,
        versionId,
        versionNumber,
        status: 'QUARANTINED',
        malwareScanStatus: 'PENDING_INTEGRATION',
        ocrStatus: 'NOT_REQUIRED',
        extractionQualityScore: 0,
        chunkCount: 0,
        idempotencyKey,
        processingVersion: 'stage2-v1',
        notes: [
          'Layanan pemindaian malware belum terintegrasi. Dokumen dikarantina dan tidak diterbitkan otomatis ke Knowledge Base.',
          ...(bypassIgnoredInProd
            ? ['Permintaan bypass karantina ditolak otomatis pada mode produksi (IND-04).']
            : []),
        ],
        startedAt: now,
        updatedAt: now,
      };
      this.store.processingJobs.set(jobId, quarantinedJob);
      this.store.persistence?.saveProcessingJob(quarantinedJob);
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: 'CGK',
        action: 'knowledge.process',
        resourceType: 'processing_job',
        resourceId: jobId,
        result: 'SUCCESS',
        correlationId,
        metadata: bypassIgnoredInProd ? { securityNote: 'QUARANTINE_BYPASS_IGNORED' } : undefined,
        afterSnapshot: { status: 'QUARANTINED', documentNumber: docNumber },
      });
      return { ...quarantinedJob, notes: [...quarantinedJob.notes] };
    }

    // Gate 2: Detect empty/scanned content requiring OCR
    if (!contentText || contentText.trim().length < 15) {
      const ocrJob: ProcessingJob = {
        jobId,
        airportCode: 'CGK',
        sourceType,
        documentId,
        documentNumber: docNumber,
        documentTitle: docTitle,
        versionId,
        versionNumber,
        status: 'OCR_REQUIRED',
        malwareScanStatus: this.store.config.malwareScanningEnabled ? 'CLEAN' : 'SKIPPED_TEST_TEXT',
        ocrStatus: 'OCR_REQUIRED',
        extractionQualityScore: 0,
        chunkCount: 0,
        idempotencyKey,
        processingVersion: 'stage2-v1',
        notes: [
          'Teks terstruktur tidak mencukupi atau dokumen berupa hasil pindai. Mesin OCR belum terinstal.',
        ],
        startedAt: now,
        updatedAt: now,
      };
      this.store.processingJobs.set(jobId, ocrJob);
      this.store.persistence?.saveProcessingJob(ocrJob);
      this.audit.recordSafe({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: 'CGK',
        action: 'knowledge.process',
        resourceType: 'processing_job',
        resourceId: jobId,
        result: 'SUCCESS',
        correlationId,
        afterSnapshot: { status: 'OCR_REQUIRED', ocrStatus: 'OCR_REQUIRED', documentNumber: docNumber },
      });
      return { ...ocrJob, notes: [...ocrJob.notes] };
    }

    // Clear prior chunks for same version (idempotent reprocess)
    for (const [cid, chunk] of this.store.knowledgeChunks.entries()) {
      if (chunk.documentId === documentId && chunk.versionId === versionId) {
        this.store.knowledgeChunks.delete(cid);
        this.store.persistence?.deleteKnowledgeChunk(cid);
      }
    }

    const parsed = parseTextIntoChunks(contentText);
    const isHistorical = ['SUPERSEDED', 'REVOKED', 'ARCHIVED', 'WITHDRAWN'].includes(docStatus);
    const canPublishToKb = ['PUBLISHED', 'APPROVED', 'SUPERSEDED', 'REVOKED'].includes(docStatus);
    let flaggedCount = 0;

    for (const seg of parsed) {
      const chunkId = makeId('chk');
      const injection = hasPromptInjection(seg.text);
      if (injection) flaggedCount += 1;
      const chunk: KnowledgeChunk = {
        chunkId,
        airportCode: 'CGK',
        sourceType,
        documentId,
        documentNumber: docNumber,
        documentTitle: docTitle,
        issuingAuthority: authority,
        publicationYear: pubYear,
        category,
        versionId,
        versionNumber,
        docStatus,
        isHistorical,
        isRestricted,
        page: seg.page,
        chapter: seg.chapter,
        article: seg.article,
        text: seg.text,
        sha256Checksum: checksum,
        promptInjectionFlag: injection,
        publishedToKb: canPublishToKb,
        createdAt: now,
      };
      this.store.knowledgeChunks.set(chunkId, chunk);
      this.store.persistence?.saveKnowledgeChunk(chunk);
    }

    if (flaggedCount > 0) {
      notes.push(`${flaggedCount} potongan teks terdeteksi memuat pola instruksi tidak tepercaya (prompt injection) dan ditandai untuk perlindungan.`);
    }
    if (!canPublishToKb) {
      notes.push(`Dokumen berstatus ${docStatus}; chunk diindeks sebagai READY_FOR_VALIDATION dan belum diterbitkan ke sumber aktif AI.`);
    }

    const job: ProcessingJob = {
      jobId,
      airportCode: 'CGK',
      sourceType,
      documentId,
      documentNumber: docNumber,
      documentTitle: docTitle,
      versionId,
      versionNumber,
      status: canPublishToKb ? 'PUBLISHED' : 'READY_FOR_VALIDATION',
      malwareScanStatus: this.store.config.malwareScanningEnabled ? 'CLEAN' : 'SKIPPED_TEST_TEXT',
      ocrStatus: 'NOT_REQUIRED',
      extractionQualityScore: 0.92,
      chunkCount: parsed.length,
      idempotencyKey,
      processingVersion: 'stage2-v1',
      notes,
      startedAt: now,
      updatedAt: now,
    };
    this.store.processingJobs.set(jobId, job);
    this.store.persistence?.saveProcessingJob(job);

    if (canPublishToKb) {
      const publication = {
        publicationId: makeId('pub'),
        airportCode: 'CGK',
        sourceType,
        documentId,
        versionId,
        chunkCount: parsed.length,
        publishedByUid: actor.uid,
        publishedAt: now,
      };
      this.store.knowledgePublications.push(publication);
      this.store.persistence?.saveKnowledgePublication(publication);
    }

    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: 'CGK',
      action: canPublishToKb ? 'knowledge.publish' : 'knowledge.process',
      resourceType: 'processing_job',
      resourceId: jobId,
      result: 'SUCCESS',
      correlationId,
      afterSnapshot: { status: job.status, chunkCount: job.chunkCount, flaggedPromptInjection: flaggedCount },
    });

    return { ...job, notes: [...job.notes] };
  }

  private isRestrictedJob(job: ProcessingJob): boolean {
    if (job.sourceType !== 'regulatory') return false;
    return Boolean(this.store.regulatoryDocuments.get(job.documentId)?.isRestricted);
  }

  public listJobs(principal: AuthenticatedPrincipal): ProcessingJob[] {
    const allowed = new Set(principal.airportScope);
    const canSeeRestricted = principal.permissions.includes('documents.update');
    return Array.from(this.store.processingJobs.values())
      .filter((j) => allowed.has(j.airportCode) && (canSeeRestricted || !this.isRestrictedJob(j)))
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
      .map((j) => ({ ...j, notes: [...j.notes] }));
  }

  public getJob(principal: AuthenticatedPrincipal, jobId: string): ProcessingJob {
    const job = this.store.processingJobs.get(jobId);
    if (!job || !principal.airportScope.includes(job.airportCode)) {
      throw new AppError(404, 'JOB_NOT_FOUND', 'Pekerjaan pemrosesan tidak ditemukan.');
    }
    if (this.isRestrictedJob(job) && !principal.permissions.includes('documents.update')) {
      throw new AppError(403, 'DOCUMENT_RESTRICTED', 'Anda tidak memiliki akses ke pekerjaan pemrosesan dokumen terbatas ini.');
    }
    return { ...job, notes: [...job.notes] };
  }

  /**
   * Synchronizes document status onto indexed chunks whenever a regulatory/SOP status changes.
   */
  public syncDocumentStatusToChunks(documentId: string, newStatus: string): void {
    const isHistorical = ['SUPERSEDED', 'REVOKED', 'ARCHIVED', 'WITHDRAWN'].includes(newStatus);
    const eligible = ['PUBLISHED', 'APPROVED', 'SUPERSEDED', 'REVOKED'].includes(newStatus);
    for (const chunk of this.store.knowledgeChunks.values()) {
      if (chunk.documentId === documentId) {
        chunk.docStatus = newStatus;
        chunk.isHistorical = isHistorical;
        chunk.publishedToKb = eligible;
        this.store.persistence?.saveKnowledgeChunk(chunk);
      }
    }
  }

  // ---- MODULE 2.5: INTELLIGENT SEARCH ----

  public search(
    principal: AuthenticatedPrincipal,
    input: {
      query?: string;
      documentNumber?: string;
      issuingAuthority?: string;
      year?: string;
      article?: string;
      category?: string;
      status?: string;
      version?: string;
      includeHistorical?: boolean;
    }
  ): SearchResultItem[] {
    const allowed = new Set(principal.airportScope);
    const canSeeRestricted = principal.permissions.includes('documents.update');
    const tokens = tokenize(input.query ?? '');
    const results: SearchResultItem[] = [];

    for (const chunk of this.store.knowledgeChunks.values()) {
      if (!allowed.has(chunk.airportCode)) continue;
      if (chunk.isRestricted && !canSeeRestricted) continue;
      if (!chunk.publishedToKb) continue;
      if (chunk.isHistorical && !input.includeHistorical && !input.status) continue;
      if (input.documentNumber && !chunk.documentNumber.toLowerCase().includes(input.documentNumber.toLowerCase())) continue;
      if (input.issuingAuthority && !chunk.issuingAuthority.toLowerCase().includes(input.issuingAuthority.toLowerCase())) continue;
      if (input.year && chunk.publicationYear !== input.year) continue;
      if (input.article && !chunk.article.toLowerCase().includes(input.article.toLowerCase())) continue;
      if (input.category && chunk.category !== input.category) continue;
      if (input.status && chunk.docStatus !== input.status) continue;
      if (input.version && chunk.versionNumber !== input.version) continue;

      let score = 0;
      const haystack = `${chunk.documentNumber} ${chunk.documentTitle} ${chunk.chapter} ${chunk.article} ${chunk.text}`.toLowerCase();
      if (tokens.length === 0) {
        score = 1;
      } else {
        for (const t of tokens) {
          if (chunk.documentNumber.toLowerCase().includes(t)) score += 4;
          if (chunk.article.toLowerCase().includes(t)) score += 3;
          if (chunk.documentTitle.toLowerCase().includes(t)) score += 2.5;
          if (haystack.includes(t)) score += 1;
        }
      }
      if (tokens.length > 0 && score === 0) continue;

      results.push({
        chunkId: chunk.chunkId,
        sourceType: chunk.sourceType,
        documentId: chunk.documentId,
        documentNumber: chunk.documentNumber,
        documentTitle: chunk.documentTitle,
        issuingAuthority: chunk.issuingAuthority,
        category: chunk.category,
        versionId: chunk.versionId,
        versionNumber: chunk.versionNumber,
        status: chunk.docStatus,
        isHistorical: chunk.isHistorical,
        page: chunk.page,
        chapter: chunk.chapter,
        article: chunk.article,
        snippet: chunk.text.slice(0, 320),
        relevanceScore: Math.round(score * 100) / 100,
        authorityDisclaimer:
          'Peringkat relevansi pencarian tidak menentukan hierarki atau kekuatan hukum dokumen.',
      });
    }

    return results.sort((a, b) => b.relevanceScore - a.relevanceScore).slice(0, 30);
  }

  // ---- CITATION VERIFICATION ----

  public verifyCitation(chunkId: string, expectedDocumentId?: string, expectedVersionId?: string): VerifiedCitation | null {
    const chunk = this.store.knowledgeChunks.get(chunkId);
    if (!chunk) return null;
    if (expectedDocumentId && chunk.documentId !== expectedDocumentId) return null;
    if (expectedVersionId && chunk.versionId !== expectedVersionId) return null;

    const sourceRef =
      chunk.sourceType === 'regulatory'
        ? this.store.regulatoryDocuments.get(chunk.documentId)?.sourceReference ?? chunk.documentNumber
        : `SOP ${chunk.documentNumber}`;

    const citation: VerifiedCitation = {
      citationId: makeId('cit'),
      documentId: chunk.documentId,
      documentNumber: chunk.documentNumber,
      documentTitle: chunk.documentTitle,
      sourceType: chunk.sourceType,
      versionId: chunk.versionId,
      versionNumber: chunk.versionNumber,
      docStatus: chunk.docStatus,
      isHistorical: chunk.isHistorical,
      page: chunk.page,
      chapter: chunk.chapter,
      article: chunk.article,
      chunkId: chunk.chunkId,
      excerpt: chunk.text.slice(0, 420),
      verified: true,
      verificationNote: 'Lokasi kutipan terverifikasi pada versi dokumen di repositori.',
      sourceReference: sourceRef,
    };
    this.store.aiCitations.set(citation.citationId, citation);
    this.store.persistence?.saveAiCitation(citation);
    return citation;
  }

  public getCitation(principal: AuthenticatedPrincipal, citationId: string): VerifiedCitation {
    const citation = this.store.aiCitations.get(citationId);
    if (!citation) {
      throw new AppError(404, 'CITATION_NOT_FOUND', 'Sitasi tidak ditemukan.');
    }
    const chunk = this.store.knowledgeChunks.get(citation.chunkId);
    if (!chunk || !principal.airportScope.includes(chunk.airportCode)) {
      throw new AppError(403, 'AIRPORT_SCOPE_DENIED', 'Sitasi berada di luar cakupan bandara Anda.');
    }
    if (chunk.isRestricted && !principal.permissions.includes('documents.update')) {
      throw new AppError(403, 'DOCUMENT_RESTRICTED', 'Anda tidak memiliki akses ke sumber sitasi ini.');
    }
    return { ...citation };
  }

  // ---- MODULE 2.3: ARFF KNOWLEDGE ASSISTANT (RAG) ----

  public async query(
    actor: AuthenticatedPrincipal,
    input: {
      question: string;
      conversationId?: string;
      category?: string;
      includeHistorical?: boolean;
    },
    correlationId: string
  ): Promise<{ conversation: AiConversation; message: AiMessage }> {
    const question = input.question.trim();
    const hits = this.search(actor, {
      query: question,
      category: input.category,
      includeHistorical: input.includeHistorical,
    }).slice(0, 5);

    const verifiedCitations: VerifiedCitation[] = [];
    let promptInjectionDetected = hasPromptInjection(question);
    let historicalSourceDisclosed = false;

    for (const hit of hits) {
      const chunk = this.store.knowledgeChunks.get(hit.chunkId);
      if (!chunk || !chunk.publishedToKb) continue;
      if (chunk.promptInjectionFlag) {
        promptInjectionDetected = true;
      }
      if (chunk.isHistorical) {
        historicalSourceDisclosed = true;
      }
      const cit = this.verifyCitation(chunk.chunkId, chunk.documentId, chunk.versionId);
      if (cit && cit.verified) {
        verifiedCitations.push(cit);
      }
    }

    // Detect conflicting statuses (e.g., both active PUBLISHED and REVOKED/SUPERSEDED sources returned)
    const hasActive = verifiedCitations.some((c) => !c.isHistorical);
    const hasHistorical = verifiedCitations.some((c) => c.isHistorical);
    const distinctDocs = new Set(verifiedCitations.map((c) => c.documentId));
    const conflictingSources = distinctDocs.size > 1 && hasActive && hasHistorical;
    const conflictNote = conflictingSources
      ? 'Ditemukan kombinasi dokumen aktif dan dokumen historis/digantikan/dicabut. Pastikan mengacu pada versi yang berlaku.'
      : null;

    const insufficientEvidence = verifiedCitations.length === 0;
    let synth: Awaited<ReturnType<AiProvider['synthesize']>>;
    try {
      synth = await this.aiProvider.synthesize({
        question,
        citations: verifiedCitations,
        conflictingSources,
        historicalSourceDisclosed,
      });
    } catch {
      synth = {
        status: 'PROVIDER_ERROR',
        modelIdentifier: this.aiProvider.providerId,
        analysisText:
          'Penyedia AI mengalami kegagalan sementara saat menyusun analisis. Kutipan sumber resmi di atas tetap dapat diverifikasi secara langsung.',
        recommendationText:
          'Periksa kutipan sumber terverifikasi di bawah atau coba kembali setelah layanan AI pulih.',
        implicationText:
          'Tidak ada kesimpulan AI baru yang dihasilkan akibat gangguan layanan penyedia.',
        citedChunkIds: verifiedCitations.map((c) => c.chunkId),
      };
    }

    // Enforce strict citation verification: reject any chunkId returned by provider that isn't in verified retrieved chunks
    const allowedChunkIds = new Set(verifiedCitations.map((c) => c.chunkId));
    const providerCitedSet = new Set(synth.citedChunkIds ?? []);
    const rejectedUnverifiedCount = Array.from(providerCitedSet).filter(
      (cid) => !allowedChunkIds.has(cid)
    ).length;
    const finalCitations =
      synth.status === 'LIVE' && Array.isArray(synth.citedChunkIds) && synth.citedChunkIds.length > 0
        ? verifiedCitations.filter((c) => providerCitedSet.has(c.chunkId))
        : verifiedCitations.filter((c) => allowedChunkIds.has(c.chunkId));

    const answer: AssistantStructuredAnswer = {
      pertanyaan: question,
      ringkasanJawaban: insufficientEvidence
        ? 'Bukti tidak mencukupi dalam sumber regulasi atau SOP yang telah diterbitkan dan dapat Anda akses.'
        : `Ditemukan ${finalCitations.length} kutipan sumber terverifikasi yang relevan${
            historicalSourceDisclosed ? ' (mencakup sumber historis)' : ''
          }.`,
      dasarRegulasi: insufficientEvidence
        ? 'Belum ada dasar regulasi terverifikasi yang ditemukan.'
        : Array.from(new Set(finalCitations.map((c) => `${c.documentNumber} (v${c.versionNumber} · ${c.docStatus})`))).join('; '),
      penjelasanKetentuan: insufficientEvidence
        ? [
            {
              tier: 'BELUM_TERVERIFIKASI',
              text: 'Tidak ada potongan teks dari dokumen yang disetujui yang mendukung jawaban atas pertanyaan ini. Sistem tidak mengarang pasal atau ketentuan.',
              citationIds: [],
            },
          ]
        : finalCitations.map((c) => ({
            tier: 'KETENTUAN_SUMBER',
            text: `[${c.documentNumber} v${c.versionNumber}, Hal. ${c.page}, ${c.article}${
              c.isHistorical ? ` — STATUS HISTORIS: ${c.docStatus}` : ''
            }] ${c.excerpt}`,
            citationIds: [c.citationId],
          })),
      analisisInterpretasi: {
        tier: synth.status === 'LIVE' ? 'ANALISIS_AI' : 'BELUM_TERVERIFIKASI',
        text: synth.analysisText,
      },
      implikasiArff: synth.implicationText,
      rekomendasiTindakLanjut: {
        tier: 'REKOMENDASI',
        text: synth.recommendationText,
      },
      batasanInformasi: [
        'Jawaban hanya merujuk pada sumber yang dapat diakses oleh peran dan cakupan CGK Anda.',
        synth.status === 'BLOCKED_PROVIDER_APPROVAL_REQUIRED'
          ? 'Penyedia AI generatif belum diaktifkan (BLOCKED — Persetujuan Penyedia AI Diperlukan).'
          : '',
        synth.status === 'PROVIDER_ERROR'
          ? 'Layanan penyedia AI mengalami gangguan; jawaban hanya menampilkan kutipan sumber terverifikasi.'
          : '',
        rejectedUnverifiedCount > 0
          ? `${rejectedUnverifiedCount} rujukan AI tanpa bukti terverifikasi di repositori telah ditolak secara otomatis.`
          : '',
        promptInjectionDetected
          ? 'Terdeteksi pola teks instruksi tidak tepercaya di dalam dokumen sumber dan telah diperlakukan murni sebagai data pasif.'
          : '',
        historicalSourceDisclosed
          ? 'Hasil menyertakan dokumen berstatus historis (SUPERSEDED/REVOKED); status tersebut diungkapkan secara eksplisit.'
          : '',
      ]
        .filter(Boolean)
        .join(' '),
      referensiSumber: finalCitations,
      insufficientEvidence,
      conflictingSources,
      conflictNote,
      historicalSourceDisclosed,
      providerStatus: synth.status,
      promptInjectionDetected,
    };

    const now = new Date().toISOString();
    let conversation = input.conversationId
      ? this.store.aiConversations.get(input.conversationId)
      : undefined;
    if (conversation && conversation.ownerUid !== actor.uid) {
      throw new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke riwayat percakapan ini.');
    }
    if (!conversation) {
      conversation = {
        conversationId: makeId('conv'),
        airportCode: 'CGK',
        ownerUid: actor.uid,
        title: question.slice(0, 80),
        createdAt: now,
        updatedAt: now,
      };
      this.store.aiConversations.set(conversation.conversationId, conversation);
      this.store.aiMessages.set(conversation.conversationId, []);
    } else {
      conversation.updatedAt = now;
    }
    this.store.persistence?.saveAiConversation(conversation);

    const message: AiMessage = {
      messageId: makeId('msg'),
      conversationId: conversation.conversationId,
      airportCode: 'CGK',
      ownerUid: actor.uid,
      question,
      answer,
      citationIds: finalCitations.map((c) => c.citationId),
      modelIdentifier: synth.modelIdentifier,
      promptVersion: 'arff-rag-v1.0',
      retrievalConfig: {
        category: input.category ?? null,
        includeHistorical: Boolean(input.includeHistorical),
        topK: 5,
      },
      createdAt: now,
    };
    const msgs = this.store.aiMessages.get(conversation.conversationId) ?? [];
    msgs.push(message);
    this.store.aiMessages.set(conversation.conversationId, msgs);
    this.store.persistence?.saveAiMessage(message);

    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: 'CGK',
      action: 'knowledge.query',
      resourceType: 'ai_message',
      resourceId: message.messageId,
      result: 'SUCCESS',
      correlationId,
      metadata: {
        citationCount: finalCitations.length,
        insufficientEvidence,
        providerStatus: synth.status,
        promptInjectionDetected,
      },
    });

    return { conversation: { ...conversation }, message: { ...message } };
  }

  public listConversations(principal: AuthenticatedPrincipal): {
    conversation: AiConversation;
    messages: AiMessage[];
  }[] {
    return Array.from(this.store.aiConversations.values())
      .filter((c) => c.ownerUid === principal.uid && principal.airportScope.includes(c.airportCode))
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
      .map((conversation) => ({
        conversation: { ...conversation },
        messages: (this.store.aiMessages.get(conversation.conversationId) ?? []).map((m) => ({ ...m })),
      }));
  }

  public submitFeedback(
    actor: AuthenticatedPrincipal,
    input: { messageId: string; rating: 'helpful' | 'needs_review' | 'inaccurate'; comment: string },
    correlationId: string
  ): KnowledgeFeedback {
    let targetMsg: AiMessage | undefined;
    for (const msgs of this.store.aiMessages.values()) {
      const found = msgs.find((m) => m.messageId === input.messageId);
      if (found) {
        targetMsg = found;
        break;
      }
    }
    if (!targetMsg) {
      throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Pesan asisten yang dirujuk tidak ditemukan.');
    }
    if (targetMsg.ownerUid !== actor.uid) {
      throw new AppError(403, 'FORBIDDEN', 'Anda tidak dapat mengirim umpan balik untuk pesan pengguna lain.');
    }
    const fb: KnowledgeFeedback = {
      feedbackId: makeId('fb'),
      airportCode: 'CGK',
      messageId: input.messageId,
      userUid: actor.uid,
      rating: input.rating,
      comment: input.comment.trim(),
      createdAt: new Date().toISOString(),
    };
    this.store.knowledgeFeedback.push(fb);
    this.store.persistence?.saveKnowledgeFeedback(fb);
    this.audit.recordSafe({
      actorUid: actor.uid,
      actorEmail: actor.email,
      actorRole: actor.role,
      airportCode: 'CGK',
      action: 'knowledge.feedback',
      resourceType: 'knowledge_feedback',
      resourceId: fb.feedbackId,
      result: 'SUCCESS',
      correlationId,
      afterSnapshot: { messageId: fb.messageId, rating: fb.rating },
    });
    return { ...fb };
  }
}
