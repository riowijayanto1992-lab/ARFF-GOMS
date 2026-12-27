import type { ApiErrorPayload } from '../../shared/types.ts';
import type {
  AiConversation,
  AiMessage,
  AnalysisStatus,
  KnowledgeDashboardStats,
  KnowledgeFeedback,
  ProcessingJob,
  RegulatoryAnalysis,
  RegulatoryCategory,
  RegulatoryChangeItem,
  RegulatoryDocument,
  RegulatoryLifecycleStatus,
  RegulatoryRelationship,
  RegulatoryVersion,
  RelationshipType,
  SearchResultItem,
  SopApproval,
  SopDocument,
  SopVersion,
  VerifiedCitation,
} from '../../shared/knowledgeTypes.ts';
import type { ConfidentialityLevel, DocumentGroupCode } from '../../shared/documentTaxonomy.ts';
import { ApiClientError, triggerUnauthorized } from './client.ts';

async function kRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'ARFF-GOMS-Web');
  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    let payload: ApiErrorPayload | null = null;
    try {
      payload = (await response.json()) as ApiErrorPayload;
    } catch {
      payload = null;
    }
    const code = payload?.error?.code ?? 'REQUEST_FAILED';
    const message = payload?.error?.message ?? `Permintaan gagal (HTTP ${response.status}).`;
    const correlationId =
      payload?.error?.correlationId ?? response.headers.get('x-correlation-id') ?? '';
    if (response.status === 401) {
      triggerUnauthorized();
    }
    throw new ApiClientError(response.status, code, message, correlationId, payload?.error?.details);
  }

  return (await response.json()) as T;
}

function buildQuery(params: Record<string, string | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const knowledgeApi = {
  dashboard: () => kRequest<{ stats: KnowledgeDashboardStats }>('/api/knowledge/dashboard'),

  regulatory: {
    list: (filters: {
      search?: string;
      category?: string;
      group?: string;
      subCategory?: string;
      issuingAuthority?: string;
      year?: string;
      status?: string;
      version?: string;
      confidentiality?: string;
      language?: string;
    } = {}) =>
      kRequest<{ items: RegulatoryDocument[]; total: number }>(
        `/api/regulatory${buildQuery(filters)}`
      ),
    get: (id: string) =>
      kRequest<{
        document: RegulatoryDocument;
        versions: RegulatoryVersion[];
        relationships: RegulatoryRelationship[];
      }>(`/api/regulatory/${encodeURIComponent(id)}`),
    register: (body: {
      documentNumber: string;
      documentTitle: string;
      documentType: string;
      issuingAuthority: string;
      publicationDate: string;
      effectiveDate: string;
      expirationDate?: string | null;
      versionNumber: string;
      language: 'id' | 'en' | 'bilingual';
      regulatoryCategory: RegulatoryCategory;
      operationalDomain: string;
      sourceReference: string;
      contentText: string;
      isRestricted?: boolean;
      documentGroup?: DocumentGroupCode | null;
      subCategory?: string | null;
      jurisdiction?: string | null;
      enactmentDate?: string | null;
      revisionNumber?: string | null;
      amendmentNumber?: string | null;
      confidentialityLevel?: ConfidentialityLevel | null;
      documentOwner?: string | null;
      accountableUnit?: string | null;
      parentRegulationRef?: string | null;
      pageCount?: number | null;
    }) =>
      kRequest<{ document: RegulatoryDocument; version: RegulatoryVersion }>('/api/regulatory', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    createVersion: (
      id: string,
      body: { versionNumber: string; contentText: string; changeNote: string }
    ) =>
      kRequest<{ document: RegulatoryDocument; version: RegulatoryVersion }>(
        `/api/regulatory/${encodeURIComponent(id)}/versions`,
        { method: 'POST', body: JSON.stringify(body) }
      ),
    verifyChecksum: (id: string, versionId?: string) =>
      kRequest<{
        verification: {
          documentId: string;
          versionId: string;
          storedChecksum: string;
          computedChecksum: string;
          verified: boolean;
        };
      }>(`/api/regulatory/${encodeURIComponent(id)}/verify-checksum${buildQuery({ versionId })}`),
    transition: (id: string, nextStatus: RegulatoryLifecycleStatus, note: string) =>
      kRequest<{ document: RegulatoryDocument }>(
        `/api/regulatory/${encodeURIComponent(id)}/transition`,
        { method: 'POST', body: JSON.stringify({ nextStatus, note }) }
      ),
    addRelationship: (
      id: string,
      body: {
        targetDocumentId: string;
        relationshipType: RelationshipType;
        evidenceNote: string;
        validated?: boolean;
      }
    ) =>
      kRequest<{ relationship: RegulatoryRelationship }>(
        `/api/regulatory/${encodeURIComponent(id)}/relationships`,
        { method: 'POST', body: JSON.stringify(body) }
      ),
  },

  comparison: {
    compare: (body: {
      previousDocumentId: string;
      previousVersionId?: string;
      newDocumentId: string;
      newVersionId?: string;
      scopeNote?: string;
    }) =>
      kRequest<{ analysis: RegulatoryAnalysis; items: RegulatoryChangeItem[] }>(
        '/api/regulatory/compare',
        { method: 'POST', body: JSON.stringify(body) }
      ),
    list: () => kRequest<{ items: RegulatoryAnalysis[]; total: number }>('/api/regulatory/analyses'),
    get: (analysisId: string) =>
      kRequest<{ analysis: RegulatoryAnalysis; items: RegulatoryChangeItem[] }>(
        `/api/regulatory/analyses/${encodeURIComponent(analysisId)}`
      ),
    review: (
      analysisId: string,
      decision: Exclude<AnalysisStatus, 'DRAFT_ANALYSIS'>,
      comment: string
    ) =>
      kRequest<{ analysis: RegulatoryAnalysis }>(
        `/api/regulatory/analyses/${encodeURIComponent(analysisId)}/review`,
        { method: 'POST', body: JSON.stringify({ decision, comment }) }
      ),
  },

  sop: {
    list: (filters: { search?: string; status?: string; department?: string } = {}) =>
      kRequest<{ items: SopDocument[]; total: number }>(`/api/sop${buildQuery(filters)}`),
    get: (id: string) =>
      kRequest<{ sop: SopDocument; versions: SopVersion[]; approvals: SopApproval[] }>(
        `/api/sop/${encodeURIComponent(id)}`
      ),
    create: (body: {
      sopNumber: string;
      sopTitle: string;
      department: string;
      processOwner: string;
      version: string;
      revisionDate: string;
      effectiveDate: string;
      reviewDate: string;
      approvalAuthority: string;
      relatedRegulationIds?: string[];
      linkedFormRefs?: string[];
      contentText: string;
    }) =>
      kRequest<{ sop: SopDocument; version: SopVersion }>('/api/sop', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    submit: (id: string) =>
      kRequest<{ sop: SopDocument }>(`/api/sop/${encodeURIComponent(id)}/submit`, {
        method: 'POST',
      }),
    review: (id: string, decision: 'UNDER_REVIEW' | 'RETURNED_FOR_REVISION', comment: string) =>
      kRequest<{ sop: SopDocument }>(`/api/sop/${encodeURIComponent(id)}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision, comment }),
      }),
    approve: (id: string, decision: 'APPROVED' | 'REJECTED', comment: string) =>
      kRequest<{ sop: SopDocument; approval: SopApproval }>(
        `/api/sop/${encodeURIComponent(id)}/approve`,
        { method: 'POST', body: JSON.stringify({ decision, comment }) }
      ),
    publish: (id: string) =>
      kRequest<{ sop: SopDocument }>(`/api/sop/${encodeURIComponent(id)}/publish`, {
        method: 'POST',
      }),
    createRevision: (
      id: string,
      body: { version: string; contentText: string; changeNote: string }
    ) =>
      kRequest<{ sop: SopDocument; version: SopVersion }>(
        `/api/sop/${encodeURIComponent(id)}/versions`,
        { method: 'POST', body: JSON.stringify(body) }
      ),
  },

  processing: {
    process: (
      sourceType: 'regulatory' | 'sop',
      id: string,
      allowQuarantineBypassForVerifiedText = false
    ) =>
      kRequest<{ job: ProcessingJob }>(
        `/api/knowledge/process/${sourceType}/${encodeURIComponent(id)}`,
        {
          method: 'POST',
          body: JSON.stringify({ allowQuarantineBypassForVerifiedText }),
        }
      ),
    listJobs: () => kRequest<{ items: ProcessingJob[]; total: number }>('/api/knowledge/jobs'),
  },

  search: (filters: {
    q?: string;
    documentNumber?: string;
    issuingAuthority?: string;
    year?: string;
    article?: string;
    category?: string;
    status?: string;
    version?: string;
    includeHistorical?: boolean;
  }) =>
    kRequest<{ items: SearchResultItem[]; total: number; authorityDisclaimer: string }>(
      `/api/knowledge/search${buildQuery(filters)}`
    ),

  assistant: {
    query: (body: {
      question: string;
      conversationId?: string;
      category?: string;
      includeHistorical?: boolean;
    }) =>
      kRequest<{ conversation: AiConversation; message: AiMessage }>('/api/knowledge/query', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    getCitation: (citationId: string) =>
      kRequest<{ citation: VerifiedCitation }>(
        `/api/knowledge/citations/${encodeURIComponent(citationId)}`
      ),
    listConversations: () =>
      kRequest<{ items: { conversation: AiConversation; messages: AiMessage[] }[]; total: number }>(
        '/api/knowledge/conversations'
      ),
    submitFeedback: (body: {
      messageId: string;
      rating: 'helpful' | 'needs_review' | 'inaccurate';
      comment: string;
    }) =>
      kRequest<{ feedback: KnowledgeFeedback }>('/api/knowledge/feedback', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
  },
};
