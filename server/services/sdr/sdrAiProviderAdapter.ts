/**
 * ARFF CORE — CR-SDR-001 (SDR-04)
 * Local Extractive RAG Provider & Inactive Generative AI Adapter.
 *
 * Mirrors existing `server/services/aiProvider.ts` (`UnconfiguredAiProvider`) governance:
 * - Zero `@google/genai` imports
 * - Zero network calls or API keys
 * - Zero billing (`estimatedCostUsd: 0`)
 * - Blocks sending L3/L4 or internal CGK data externally
 */
import type {
  SdrAiExecutionMode,
  SdrGenerativeAiProviderAdapter,
  SdrGenerativeAiRequest,
  SdrGenerativeAiResponse,
} from '../../../shared/sdrAiEngine.ts';

export class UnconfiguredGenerativeAiAdapter implements SdrGenerativeAiProviderAdapter {
  public readonly providerId = 'unconfigured-generative-approval-required';
  public readonly isConfigured = false;
  public readonly supportsExternalCalls = false as const;
  public readonly mode: SdrAiExecutionMode = 'GENERATIVE_ADAPTER_INACTIVE';

  public async synthesize(request: SdrGenerativeAiRequest): Promise<SdrGenerativeAiResponse> {
    return {
      status: 'BLOCKED_PROVIDER_APPROVAL_REQUIRED',
      providerId: this.providerId,
      message:
        request.validatedCitations.length > 0
          ? 'Penyedia Generative AI belum diaktifkan karena memerlukan persetujuan Project Owner, keamanan data L1–L4, dan otorisasi biaya terpisah (OD-SDR-04). Sistem menggunakan Extractive RAG lokal USD 0.'
          : 'Penyedia Generative AI belum diaktifkan dan tidak ada sitasi terverifikasi yang cukup untuk menjawab pertanyaan ini.',
      actualAiApiCalled: false,
      estimatedCostUsd: 0,
    };
  }
}

export function buildDeterministicExtractiveSummary(params: {
  query: string;
  taskLabel: string;
  citations: readonly {
    documentNumber: string;
    clausePath: string;
    excerpt: string;
    isHistorical: boolean;
  }[];
  uncertaintyLevel: string;
}): string {
  if (params.citations.length === 0) {
    return `Bukti sumber terverifikasi tidak mencukupi untuk menjawab kueri "${params.query}" secara aman. Sistem menolak membuat jawaban spekulatif (fail-closed: ${params.uncertaintyLevel}).`;
  }

  const lines = params.citations.slice(0, 3).map((c, idx) => {
    const tag = c.isHistorical ? '[HISTORIS — TIDAK BERLAKU AKTIF] ' : '';
    return `${idx + 1}. ${tag}${c.documentNumber} (${c.clausePath}): "${c.excerpt.slice(0, 220)}"`;
  });

  return [
    `Mode Extractive RAG Interim (USD 0 · ${params.taskLabel}).`,
    `Kutipan langsung dari sumber sintetis terverifikasi:`,
    ...lines,
  ].join('\n');
}
