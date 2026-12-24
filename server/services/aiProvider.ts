import type { VerifiedCitation } from '../../shared/knowledgeTypes.ts';

export interface AiSynthesisRequest {
  question: string;
  citations: VerifiedCitation[];
  conflictingSources: boolean;
  historicalSourceDisclosed: boolean;
}

export interface AiSynthesisResponse {
  status: 'LIVE' | 'BLOCKED_PROVIDER_APPROVAL_REQUIRED' | 'PROVIDER_ERROR';
  modelIdentifier: string;
  analysisText: string;
  recommendationText: string;
  implicationText: string;
  citedChunkIds: string[];
  errorMessage?: string;
}

export interface AiProvider {
  readonly providerId: string;
  readonly isConfigured: boolean;
  synthesize(request: AiSynthesisRequest): Promise<AiSynthesisResponse>;
}

/**
 * Default adapter enforcing ARFF-GOMS Stage 2 AI Governance:
 * No external paid LLM call is executed without explicit Project Owner approval.
 */
export class UnconfiguredAiProvider implements AiProvider {
  public readonly providerId = 'unconfigured-approval-required';
  public readonly isConfigured = false;

  public async synthesize(request: AiSynthesisRequest): Promise<AiSynthesisResponse> {
    const hasSources = request.citations.length > 0;
    return {
      status: 'BLOCKED_PROVIDER_APPROVAL_REQUIRED',
      modelIdentifier: 'BLOCKED_NO_APPROVED_PROVIDER',
      analysisText: hasSources
        ? 'Sintesis naratif oleh model AI generatif belum diaktifkan karena penyedia AI produksi masih menunggu persetujuan Project Owner (lihat STAGE_2_AI_PROVIDER_ASSESSMENT.md). Kutipan di atas diambil langsung secara deterministik dari sumber terverifikasi.'
        : 'Penyedia AI generatif belum diaktifkan dan tidak ada sumber terverifikasi yang cocok dengan pertanyaan ini.',
      recommendationText: hasSources
        ? 'Tinjau langsung teks pada tab Referensi Sumber yang telah diverifikasi di bawah. Setelah penyedia AI disetujui, analisis sintetis dapat diaktifkan melalui konfigurasi server.'
        : 'Unggah, validasi, dan terbitkan dokumen regulasi atau SOP terkait ke Knowledge Base sebelum mengajukan pertanyaan serupa.',
      implicationText:
        'Kepatuhan dan implikasi operasional ARFF harus diverifikasi langsung oleh personel berwenang berdasarkan dokumen resmi yang berlaku.',
      citedChunkIds: request.citations.map((c) => c.chunkId),
    };
  }
}
