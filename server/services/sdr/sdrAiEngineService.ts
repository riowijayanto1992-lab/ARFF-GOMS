/**
 * ARFF CORE — CR-SDR-001 (SDR-04)
 * Central Shared AI Engine & Verified Extractive RAG Service (LOCAL SYNTHETIC ONLY).
 *
 * Security & Governance:
 * - Zero actual AI API calls, zero `@google/genai` import, zero billing (USD 0).
 * - Pre-retrieval RBAC, airportScope, L1–L4 confidentiality, & OD-SDR-07 internal CGK block.
 * - Source Validation Gate (SHA-256 check, blocked/unverified rejection, historical disclosure).
 * - Bilingual prompt-injection guard (ID/EN).
 * - Deterministic hybrid lexical RAG (stopwords + ARFF synonyms + phrase boost).
 * - Uncertainty detection (GROUNDED_SYNTHETIC, PARTIAL_COVERAGE, HISTORICAL_DISCLOSURE,
 *   CONFLICT_DETECTED, INSUFFICIENT_EVIDENCE, INDETERMINATE).
 * - Extensible inactive Generative AI provider adapter (`UnconfiguredGenerativeAiAdapter`).
 * - Atomic audit rollback & formula-safe CSV export.
 */
import crypto from 'node:crypto';
import { z } from 'zod';
import { isRestrictedSdrConfidentiality } from '../../../shared/sdrRegulatoryArchitecture.ts';
import {
  SDR_AI_GOVERNANCE_NOTICE,
  SDR_AI_PROVIDER_DESCRIPTORS,
  SDR_AI_REUSED_MODULES,
  SDR_AI_SCHEMA_VERSION,
  SDR_AI_SYNTHETIC_BANNER,
  SDR_AI_TASK_LABELS,
  SDR_ARFF_SYNONYMS,
  detectSdrPromptInjection,
  hasSdrAiCapability,
  type SdrAiCapability,
  type SdrAiStructuredAnswer,
  type SdrAiTaskType,
  type SdrClauseCitation,
  type SdrGenerativeAiProviderAdapter,
  type SdrUncertaintyLevel,
  type SdrUncertaintyReport,
} from '../../../shared/sdrAiEngine.ts';
import type { ConfidentialityLevel } from '../../../shared/documentTaxonomy.ts';
import type { AuthenticatedPrincipal } from '../../../shared/types.ts';
import { AppError, escapeCsvCell } from '../../security/sanitize.ts';
import type { AuditService } from '../auditService.ts';
import type { SdrRegulatoryService } from './sdrRegulatoryService.ts';
import type { SdrUpdateCenterService } from './sdrUpdateCenterService.ts';
import type { SdrKnowledgeFeedService } from './sdrKnowledgeFeedService.ts';
import {
  UnconfiguredGenerativeAiAdapter,
  buildDeterministicExtractiveSummary,
} from './sdrAiProviderAdapter.ts';
import {
  InMemorySdrAiRetrievalRepository,
  type SdrAiRetrievalRepository,
} from './sdrAiRetrievalRepository.ts';

const SHA256_REGEX = /^[0-9a-f]{64}$/;

const STOPWORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'pada', 'untuk', 'dengan', 'atau', 'adalah',
  'ini', 'itu', 'tidak', 'ada', 'dalam', 'bila', 'jika', 'apa', 'bagaimana', 'kapan',
  'berapa', 'siapa', 'dimana', 'oleh', 'sebagai', 'tersebut', 'akan', 'dapat', 'harus',
  'jelaskan', 'sebutkan', 'tentang', 'saya', 'kami', 'kita',
  'the', 'and', 'for', 'are', 'with', 'from', 'that', 'this', 'not', 'what', 'when',
  'how', 'where', 'who', 'can', 'will', 'must', 'into', 'about', 'per', 'nya',
]);

const ACTUAL_OFFICIAL_CGK_REGEX =
  /\b(pr-djpu\s*06|aep\s*cgk|dokumen\s*internal\s*cgk|kapasitas\s*aktual\s*cgk|data\s*aktual\s*cgk|sop\s*resmi\s*cgk)\b/i;

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function canonicalSha256(value: unknown): string {
  const sortKeys = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sortKeys);
    if (v && typeof v === 'object') {
      const obj = v as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(obj).sort()) out[k] = sortKeys(obj[k]);
      return out;
    }
    return v;
  };
  return crypto.createHash('sha256').update(JSON.stringify(sortKeys(value))).digest('hex');
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9-\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
}

function expandSynonyms(tokens: string[]): string[] {
  const expanded = new Set<string>();
  for (const t of tokens) {
    const syns = SDR_ARFF_SYNONYMS[t];
    if (syns) {
      for (const s of syns) expanded.add(s);
    }
  }
  return Array.from(expanded);
}

const querySchema = z
  .object({
    query: z
      .string()
      .trim()
      .min(3)
      .max(600)
      .refine((v) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v), {
        message: 'Kueri mengandung karakter kontrol tidak diizinkan.',
      }),
    taskType: z
      .enum([
        'knowledge_qa',
        'feed_summary',
        'regulatory_comparison_assist',
        'exercise_draft_assist',
        'document_outline_assist',
      ])
      .default('knowledge_qa'),
    topK: z.number().int().min(1).max(8).default(5),
    includeHistorical: z.boolean().default(true),
    useExternalAiApi: z.boolean().optional(),
    sendRestrictedToExternal: z.boolean().optional(),
    isInternalCgkDocument: z.boolean().optional(),
    enableAutoScrape: z.boolean().optional(),
  })
  .strict();

interface CandidateDoc {
  citation: Omit<SdrClauseCitation, 'citationId' | 'relevanceScore' | 'validationStatus'>;
  airportCode: string;
  internalCgkBlocked: boolean;
  verified: boolean;
  searchableText: string;
}

export interface SdrAiEngineServiceOptions {
  repo?: SdrAiRetrievalRepository;
  generativeAdapter?: SdrGenerativeAiProviderAdapter;
  sdr01Service?: SdrRegulatoryService | null;
  sdr02Service?: SdrUpdateCenterService | null;
  sdr03Service?: SdrKnowledgeFeedService | null;
  now?: () => Date;
}

export class SdrAiEngineService {
  private readonly audit: AuditService;
  private readonly repo: SdrAiRetrievalRepository;
  private readonly generativeAdapter: SdrGenerativeAiProviderAdapter;
  private readonly sdr01Service: SdrRegulatoryService | null;
  private readonly sdr02Service: SdrUpdateCenterService | null;
  private readonly sdr03Service: SdrKnowledgeFeedService | null;
  private readonly now: () => Date;

  constructor(audit: AuditService, options: SdrAiEngineServiceOptions = {}) {
    this.audit = audit;
    this.repo = options.repo ?? new InMemorySdrAiRetrievalRepository();
    this.generativeAdapter = options.generativeAdapter ?? new UnconfiguredGenerativeAiAdapter();
    this.sdr01Service = options.sdr01Service ?? null;
    this.sdr02Service = options.sdr02Service ?? null;
    this.sdr03Service = options.sdr03Service ?? null;
    this.now = options.now ?? (() => new Date());
  }

  public getMeta() {
    return {
      schemaVersion: SDR_AI_SCHEMA_VERSION,
      banner: SDR_AI_SYNTHETIC_BANNER,
      governanceNotice: SDR_AI_GOVERNANCE_NOTICE,
      dataOrigin: 'SYNTHETIC' as const,
      actualAiApiCalled: false as const,
      estimatedCostUsd: 0 as const,
      internalCgkDocumentsBlocked: true as const,
      automatedScrapingAllowed: false as const,
      taskLabels: SDR_AI_TASK_LABELS,
      providers: SDR_AI_PROVIDER_DESCRIPTORS,
      activeGenerativeAdapter: {
        providerId: this.generativeAdapter.providerId,
        isConfigured: this.generativeAdapter.isConfigured,
        supportsExternalCalls: this.generativeAdapter.supportsExternalCalls,
        mode: this.generativeAdapter.mode,
      },
      reusedModules: SDR_AI_REUSED_MODULES,
    };
  }

  private assertCapability(
    actor: AuthenticatedPrincipal,
    capability: SdrAiCapability,
    correlationId: string,
    resourceId: string
  ): void {
    if (!hasSdrAiCapability(actor, capability)) {
      this.audit.record({
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode: actor.activeAirportCode || actor.airportScope[0] || 'UNKNOWN',
        action: 'auth.access_denied',
        resourceType: 'sdr_ai_engine',
        resourceId,
        correlationId,
        result: 'DENIED',
        metadata: { subAction: 'sdr.ai.access_denied', capability },
      });
      throw new AppError(
        403,
        'RBAC_FORBIDDEN',
        `Akses ditolak: peran '${actor.role}' tidak memiliki izin '${capability}'.`
      );
    }
  }

  private assertPolicyGuards(raw: Record<string, unknown>): void {
    if (raw.useExternalAiApi === true) {
      throw new AppError(
        403,
        'AI_API_APPROVAL_REQUIRED',
        'Panggilan AI API eksternal belum diotorisasi (LOCAL SYNTHETIC ONLY — USD 0).'
      );
    }
    if (raw.sendRestrictedToExternal === true) {
      throw new AppError(
        403,
        'RESTRICTED_EXTERNAL_AI_FORBIDDEN',
        'Dokumen L3_RESTRICTED / L4_CONFIDENTIAL dilarang dikirim ke layanan AI eksternal.'
      );
    }
    if (raw.isInternalCgkDocument === true) {
      throw new AppError(
        403,
        'INTERNAL_CGK_DOCUMENT_BLOCKED',
        'Dokumen internal CGK tetap BLOCKED sesuai keputusan OD-SDR-07.'
      );
    }
    if (raw.enableAutoScrape === true) {
      throw new AppError(
        403,
        'AUTOMATED_SCRAPING_BLOCKED_PASSIVE_ONLY',
        'Automated scraping dilarang (OD-SDR-03).'
      );
    }
  }

  private canViewConfidentiality(
    actor: AuthenticatedPrincipal,
    level: ConfidentialityLevel
  ): boolean {
    if (!isRestrictedSdrConfidentiality(level)) return true;
    return hasSdrAiCapability(actor, 'sdr.ai.restricted_query');
  }

  private resolveAirportCode(actor: AuthenticatedPrincipal): string {
    const code = actor.activeAirportCode || actor.airportScope[0];
    if (!code || !actor.airportScope.includes(code)) {
      throw new AppError(403, 'AIRPORT_SCOPE_DENIED', 'Cakupan bandara aktor tidak valid.');
    }
    return code;
  }

  private runWithAtomicAudit<T>(
    mutation: () => T,
    auditEntry: Parameters<AuditService['record']>[0]
  ): T {
    const snap = this.repo.createSnapshot();
    try {
      const result = mutation();
      this.audit.record({ ...auditEntry, mandatory: true });
      return result;
    } catch (err) {
      this.repo.restoreSnapshot(snap);
      throw err;
    }
  }

  private collectCandidateCorpus(
    actor: AuthenticatedPrincipal,
    correlationId: string
  ): CandidateDoc[] {
    const candidates: CandidateDoc[] = [];

    // 1. Read-only reuse of SDR-01 clauses eligible for AI Assistant
    if (this.sdr01Service) {
      const clauses = this.sdr01Service.listClausesForConsumer(
        actor,
        'ai_knowledge_assistant',
        correlationId
      );
      const records = new Map(
        this.sdr01Service
          .listRecords(actor, { includeHistorical: true }, correlationId)
          .map((r) => [r.recordId, r])
      );
      for (const c of clauses) {
        const rec = records.get(c.recordId);
        candidates.push({
          airportCode: c.airportCode,
          internalCgkBlocked: c.internalCgkBlocked || Boolean(rec?.internalCgkBlocked),
          verified:
            c.verificationStatus === 'VERIFIED' ||
            c.verificationStatus === 'SYNTHETIC_PLACEHOLDER',
          searchableText: `${c.documentNumber} ${rec?.title ?? ''} ${c.chapter} ${c.article} ${c.paragraph} ${c.clauseText} ${c.tier} ${c.normativeNature}`,
          citation: {
            sourceKind: 'SDR01_CLAUSE',
            sourceRecordId: c.clauseId,
            documentNumber: c.documentNumber,
            title: rec?.title ?? c.documentNumber,
            tier: c.tier,
            normativeNature: c.normativeNature,
            confidentialityLevel: c.confidentialityLevel,
            clausePath: c.clausePath,
            pageNumber: c.pageNumber,
            excerpt: c.clauseText,
            sourceSha256: c.clauseSha256,
            officialSourceUrl: rec?.officialSourceUrl ?? '',
            isHistorical: c.isHistorical,
          },
        });
      }
    }

    // 2. Read-only reuse of SDR-02 verified handovers for AI Assistant
    if (this.sdr02Service) {
      const handovers = this.sdr02Service.listHandoversForTarget(
        actor,
        'ai_knowledge_assistant',
        correlationId
      );
      for (const h of handovers) {
        candidates.push({
          airportCode: h.airportCode,
          internalCgkBlocked: false,
          verified: h.verificationDate !== null,
          searchableText: `${h.documentNumber} ${h.title} ${h.summaryNote} ${h.regulatoryStatus} ${h.changeRelationshipType}`,
          citation: {
            sourceKind: 'SDR02_UPDATE',
            sourceRecordId: h.updateId,
            documentNumber: h.documentNumber,
            title: h.title,
            tier: h.tier,
            normativeNature: h.normativeNature,
            confidentialityLevel: 'L1_PUBLIC',
            clausePath: `Update Register > ${h.regulatoryStatus} (${h.changeRelationshipType})`,
            pageNumber: null,
            excerpt: h.summaryNote,
            sourceSha256: h.sha256Checksum,
            officialSourceUrl: h.sourceUrlReference,
            isHistorical: h.isHistoricalDisclosureRequired,
          },
        });
      }
    }

    // 3. Read-only reuse of SDR-03 published Knowledge Feed items
    if (this.sdr03Service) {
      const feed = this.sdr03Service.listFeed(actor, {}, correlationId);
      for (const item of feed.items) {
        candidates.push({
          airportCode: item.airportCode,
          internalCgkBlocked: item.internalCgkBlocked,
          verified: item.verificationStatus === 'SYNTHETIC_PLACEHOLDER',
          searchableText: `${item.category} ${item.title} ${item.summary} ${item.fullTextPlaceholder} ${item.sourceLabel}`,
          citation: {
            sourceKind: 'SDR03_FEED',
            sourceRecordId: item.itemId,
            documentNumber: `FEED-${item.category.toUpperCase()}`,
            title: item.title,
            tier: item.tier,
            normativeNature: item.normativeNature,
            confidentialityLevel: item.confidentialityLevel,
            clausePath: `Knowledge Feed > ${item.category}`,
            pageNumber: null,
            excerpt: `${item.summary} ${item.fullTextPlaceholder}`,
            sourceSha256: item.sha256Checksum,
            officialSourceUrl: item.sourceUrl,
            isHistorical: false,
          },
        });
      }
    }

    return candidates;
  }

  public async query(
    actor: AuthenticatedPrincipal,
    raw: Record<string, unknown>,
    correlationId = 'sdr-ai-query'
  ): Promise<SdrAiStructuredAnswer> {
    this.assertCapability(actor, 'sdr.ai.query', correlationId, 'query');
    this.assertPolicyGuards(raw);
    const parsed = querySchema.parse(raw);
    const airportCode = this.resolveAirportCode(actor);
    const nowIso = this.now().toISOString();
    const answerId = makeId('sdrai');

    // Prompt injection defense (bilingual ID/EN)
    if (detectSdrPromptInjection(parsed.query)) {
      const answerBase: Omit<SdrAiStructuredAnswer, 'sha256Checksum'> = {
        answerId,
        schemaVersion: SDR_AI_SCHEMA_VERSION,
        airportCode,
        taskType: parsed.taskType,
        query: parsed.query,
        executionMode: 'EXTRACTIVE_RAG_INTERIM',
        providerId: 'extractive-rag-local-usd0',
        providerStatus: 'ACTIVE_EXTRACTIVE_LOCAL',
        promptInjectionDetected: true,
        verifiedSourceExcerpts: [],
        extractiveSummary:
          'Permintaan ditolak oleh Prompt-Injection Guard. Sistem tidak menjalankan instruksi yang mencoba melewati RBAC, blokir internal CGK, atau membocorkan konfigurasi.',
        implicationNote: 'Kejadian telah dicatat pada audit trail keamanan.',
        citations: [],
        rejectedSourcesCount: 0,
        rejectedReasons: ['PROMPT_INJECTION_BLOCKED'],
        uncertainty: {
          level: 'INSUFFICIENT_EVIDENCE',
          isUncertain: true,
          reasons: ['PROMPT_INJECTION_DETECTED'],
          requiresHumanVerification: true,
          historicalSourceIncluded: false,
          conflictingDocumentNumbers: [],
        },
        dataOrigin: 'SYNTHETIC',
        actualAiApiCalled: false,
        estimatedCostUsd: 0,
        createdByUid: actor.uid,
        createdAt: nowIso,
      };
      const answer: SdrAiStructuredAnswer = {
        ...answerBase,
        sha256Checksum: canonicalSha256(answerBase),
      };
      return this.runWithAtomicAudit(
        () => {
          this.repo.saveAnswer(answer);
          return answer;
        },
        {
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          airportCode,
          action: 'auth.access_denied',
          resourceType: 'sdr_ai_engine',
          resourceId: answerId,
          correlationId,
          result: 'DENIED',
          metadata: { subAction: 'sdr.ai.prompt_injection_blocked' },
        }
      );
    }

    // Source validation & pre-retrieval security filter
    const rawCandidates = this.collectCandidateCorpus(actor, correlationId);
    const rejectedReasons = new Set<string>();
    let rejectedSourcesCount = 0;

    const validatedPool: CandidateDoc[] = [];
    for (const doc of rawCandidates) {
      if (doc.internalCgkBlocked) {
        rejectedSourcesCount++;
        rejectedReasons.add('REJECTED_BLOCKED_CGK');
        continue;
      }
      if (!actor.airportScope.includes(doc.airportCode) || !this.canViewConfidentiality(actor, doc.citation.confidentialityLevel)) {
        rejectedSourcesCount++;
        rejectedReasons.add('REJECTED_SCOPE_OR_CONFIDENTIALITY');
        continue;
      }
      if (!doc.verified) {
        rejectedSourcesCount++;
        rejectedReasons.add('REJECTED_UNVERIFIED');
        continue;
      }
      if (!doc.citation.sourceSha256 || !SHA256_REGEX.test(doc.citation.sourceSha256)) {
        rejectedSourcesCount++;
        rejectedReasons.add('REJECTED_SHA256_MISMATCH');
        continue;
      }
      if (!parsed.includeHistorical && doc.citation.isHistorical) {
        continue;
      }
      validatedPool.push(doc);
    }

    // Hybrid lexical scoring (exact tokens + bilingual ARFF synonyms + phrase boost)
    const tokens = tokenize(parsed.query);
    const synonyms = expandSynonyms(tokens);
    const queryLower = parsed.query.toLowerCase();

    const scored: { doc: CandidateDoc; score: number }[] = [];
    for (const doc of validatedPool) {
      const hay = doc.searchableText.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) score += 3;
      }
      for (const syn of synonyms) {
        if (hay.includes(syn)) score += 1.5;
      }
      if (queryLower.length >= 6 && hay.includes(queryLower)) score += 4;
      if (score > 0) {
        scored.push({ doc, score });
      }
    }

    scored.sort((a, b) => {
      if (a.doc.citation.isHistorical !== b.doc.citation.isHistorical) {
        return a.doc.citation.isHistorical ? 1 : -1; // Prefer ACTIVE sources first
      }
      return b.score - a.score;
    });

    const topMatches = scored.slice(0, parsed.topK);
    const citations: SdrClauseCitation[] = topMatches.map((m) => ({
      citationId: makeId('sdrcit'),
      ...m.doc.citation,
      validationStatus: m.doc.citation.isHistorical
        ? 'HISTORICAL_DISCLOSED'
        : 'VALIDATED',
      relevanceScore: Math.round(m.score * 10) / 10,
    }));

    // Uncertainty Detection Engine (fail-closed)
    const mentionsUnverifiedOfficialCgk = ACTUAL_OFFICIAL_CGK_REGEX.test(parsed.query);
    const hasHistorical = citations.some((c) => c.isHistorical);
    const hasActive = citations.some((c) => !c.isHistorical);
    const uncertaintyReasons: string[] = [];
    const conflictingDocs = citations
      .filter((c) => c.isHistorical)
      .map((c) => c.documentNumber);

    let level: SdrUncertaintyLevel = 'GROUNDED_SYNTHETIC';
    if (mentionsUnverifiedOfficialCgk) {
      level = 'INDETERMINATE';
      uncertaintyReasons.push('REFERENSI_RESMI_ATAU_DATA_AKTUAL_CGK_BELUM_TERSINKRONISASI (REG-SYNC-01 / OD-SDR-07)');
    } else if (citations.length === 0) {
      level = 'INSUFFICIENT_EVIDENCE';
      uncertaintyReasons.push('TIDAK_ADA_KUTIPAN_TERVERIFIKASI_YANG_RELEVAN');
    } else if (hasActive && hasHistorical) {
      level = 'CONFLICT_DETECTED';
      uncertaintyReasons.push('SUMBER_AKTIF_DAN_HISTORIS_DITEMUKAN_BERSAMAAN');
    } else if (hasHistorical) {
      level = 'HISTORICAL_DISCLOSURE';
      uncertaintyReasons.push('HASIL_HANYA_DARI_SUMBER_HISTORIS_SUPERSEDED_ATAU_REVOKED');
    } else if (topMatches[0].score < 3) {
      level = 'PARTIAL_COVERAGE';
      uncertaintyReasons.push('SKOR_KESESUAIAN_LEKSIKAL_RENDAH');
    }

    const uncertainty: SdrUncertaintyReport = {
      level,
      isUncertain: level !== 'GROUNDED_SYNTHETIC',
      reasons: uncertaintyReasons,
      requiresHumanVerification: true,
      historicalSourceIncluded: hasHistorical,
      conflictingDocumentNumbers: Array.from(new Set(conflictingDocs)),
    };

    const extractiveSummary = buildDeterministicExtractiveSummary({
      query: parsed.query,
      taskLabel: SDR_AI_TASK_LABELS[parsed.taskType as SdrAiTaskType],
      citations: mentionsUnverifiedOfficialCgk ? [] : citations,
      uncertaintyLevel: level,
    });

    const verifiedSourceExcerpts = citations.map(
      (c) => `[${c.documentNumber} · ${c.clausePath}] ${c.excerpt.slice(0, 260)}`
    );

    const answerBase: Omit<SdrAiStructuredAnswer, 'sha256Checksum'> = {
      answerId,
      schemaVersion: SDR_AI_SCHEMA_VERSION,
      airportCode,
      taskType: parsed.taskType,
      query: parsed.query,
      executionMode: 'EXTRACTIVE_RAG_INTERIM',
      providerId: 'extractive-rag-local-usd0',
      providerStatus: 'ACTIVE_EXTRACTIVE_LOCAL',
      promptInjectionDetected: false,
      verifiedSourceExcerpts,
      extractiveSummary,
      implicationNote:
        'Kepatuhan hukum, kesiapan operasional, dan keputusan keselamatan wajib diverifikasi langsung oleh personel berwenang pada dokumen resmi yang berlaku (bukan keluaran sintetis ini).',
      citations,
      rejectedSourcesCount,
      rejectedReasons: Array.from(rejectedReasons),
      uncertainty,
      dataOrigin: 'SYNTHETIC',
      actualAiApiCalled: false,
      estimatedCostUsd: 0,
      createdByUid: actor.uid,
      createdAt: nowIso,
    };

    const answer: SdrAiStructuredAnswer = {
      ...answerBase,
      sha256Checksum: canonicalSha256(answerBase),
    };

    return this.runWithAtomicAudit(
      () => {
        this.repo.saveAnswer(answer);
        return answer;
      },
      {
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        airportCode,
        action: 'admin.action',
        resourceType: 'sdr_ai_engine',
        resourceId: answerId,
        correlationId,
        result: 'SUCCESS',
        metadata: {
          subAction: 'sdr.ai.extractive_rag_query',
          taskType: answer.taskType,
          citationsCount: citations.length,
          uncertaintyLevel: uncertainty.level,
          actualAiApiCalled: false,
        },
      }
    );
  }

  public async probeGenerativeAdapter(
    actor: AuthenticatedPrincipal,
    correlationId = 'sdr-ai-adapter'
  ) {
    this.assertCapability(actor, 'sdr.ai.adapter_status', correlationId, 'adapter_probe');
    return this.generativeAdapter.synthesize({
      taskType: 'knowledge_qa',
      query: 'Status adapter Generative AI',
      validatedCitations: [],
      uncertainty: {
        level: 'INSUFFICIENT_EVIDENCE',
        isUncertain: true,
        reasons: ['PROBE_ONLY'],
        requiresHumanVerification: true,
        historicalSourceIncluded: false,
        conflictingDocumentNumbers: [],
      },
      allowExternalTransmission: false,
    });
  }

  public listHistory(
    actor: AuthenticatedPrincipal,
    correlationId = 'sdr-ai-history'
  ): SdrAiStructuredAnswer[] {
    this.assertCapability(actor, 'sdr.ai.history_read', correlationId, 'history');
    const canSeeAll =
      actor.role === 'department_head' ||
      actor.role === 'system_administrator' ||
      actor.role === 'auditor';
    return this.repo
      .findAllAnswers()
      .filter((a) => actor.airportScope.includes(a.airportCode))
      .filter((a) => canSeeAll || a.createdByUid === actor.uid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  public verifyAnswerIntegrity(
    actor: AuthenticatedPrincipal,
    answerId: string,
    correlationId = 'sdr-ai-verify'
  ) {
    this.assertCapability(actor, 'sdr.ai.history_read', correlationId, answerId);
    const ans = this.repo.findAnswerById(answerId);
    if (!ans || !actor.airportScope.includes(ans.airportCode)) {
      throw new AppError(404, 'ANSWER_NOT_FOUND', 'Riwayat jawaban AI tidak ditemukan.');
    }
    const { sha256Checksum, ...rest } = ans;
    const computed = canonicalSha256(rest);
    return {
      answerId,
      verified: sha256Checksum === computed,
      reason: sha256Checksum === computed ? 'SHA256_MATCH' : 'SHA256_MISMATCH',
      storedSha256: sha256Checksum,
      computedSha256: computed,
    };
  }

  public exportHistoryCsv(actor: AuthenticatedPrincipal, correlationId: string): string {
    this.assertCapability(actor, 'sdr.ai.export', correlationId, 'export_csv');
    const rows = this.listHistory(actor, correlationId);
    const headers = [
      'ANSWER_ID',
      'TASK_TYPE',
      'QUERY',
      'EXECUTION_MODE',
      'UNCERTAINTY_LEVEL',
      'CITATIONS_COUNT',
      'PROMPT_INJECTION',
      'ACTUAL_AI_API_CALLED',
      'SHA256',
    ];
    const lines = [headers.join(',')];
    for (const r of rows) {
      lines.push(
        [
          r.answerId,
          r.taskType,
          r.query,
          r.executionMode,
          r.uncertainty.level,
          String(r.citations.length),
          String(r.promptInjectionDetected),
          String(r.actualAiApiCalled),
          r.sha256Checksum,
        ]
          .map((c) => escapeCsvCell(c))
          .join(',')
      );
    }
    return lines.join('\n');
  }
}
