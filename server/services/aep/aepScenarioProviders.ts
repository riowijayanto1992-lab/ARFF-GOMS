/**
 * ARFF CORE — CR-AEP-001 Increment 03
 * Scenario Generator Provider Adapters:
 * 1. UnconfiguredAiProvider (DEFAULT) — blocks external LLM calls until approved.
 * 2. DeterministicSyntheticProvider — opt-in zero-AI, zero-cost synthetic template generator.
 *
 * Strictly zero external network/LLM calls · USD 0.
 */
import {
  AEP_SYNTHETIC_PROVIDER_ID,
  AEP_TEMPLATE_VERSION,
  AEP_UNCONFIGURED_PROVIDER_ID,
  buildDeterministicSyntheticDraft,
  type AepGeneratedBundle,
  type AepScenarioGenerationRequest,
  type AepScenarioProviderId,
} from '../../../shared/aepScenarioGenerator.ts';

export interface ScenarioGeneratorProvider {
  readonly providerId: AepScenarioProviderId;
  readonly isLiveAiConfigured: false;
  readonly description: string;
  generate(request: AepScenarioGenerationRequest): Promise<AepGeneratedBundle>;
}

/**
 * Default provider mirroring server/services/aiProvider.ts governance:
 * refuses to invoke any live/paid LLM until explicit Project Owner authorization.
 */
export class UnconfiguredAiProvider implements ScenarioGeneratorProvider {
  public readonly providerId = AEP_UNCONFIGURED_PROVIDER_ID;
  public readonly isLiveAiConfigured = false as const;
  public readonly description =
    'Default governance adapter — penyedia AI generatif belum diotorisasi (BLOCKED_NO_APPROVED_PROVIDER).';

  public async generate(
    _request: AepScenarioGenerationRequest
  ): Promise<AepGeneratedBundle> {
    return {
      status: 'BLOCKED_PROVIDER_APPROVAL_REQUIRED',
      providerId: this.providerId,
      modelIdentifier: 'BLOCKED_NO_APPROVED_PROVIDER',
      templateVersion: AEP_TEMPLATE_VERSION,
      blockedReason:
        'Penyedia AI generatif produksi belum diotorisasi oleh Project Owner (anggaran USD 0). Gunakan DeterministicSyntheticProvider untuk penyusunan draf sintetis non-produksi.',
      proposedScenarioPayload: null,
      proposedInjects: [],
      proposedObjectives: [],
      proposedEvaluationCriteria: [],
    };
  }
}

/**
 * Opt-in deterministic template engine for non-production synthetic planning.
 * Produces structured drafts anchored exclusively to Increment 01 Master Data codes
 * and verified public regulatory references (zero external AI calls, zero fabrication).
 */
export class DeterministicSyntheticProvider implements ScenarioGeneratorProvider {
  public readonly providerId = AEP_SYNTHETIC_PROVIDER_ID;
  public readonly isLiveAiConfigured = false as const;
  public readonly description =
    'Generator template sintetis deterministik (non-LLM, tanpa biaya, khusus non-produksi).';

  public async generate(
    request: AepScenarioGenerationRequest
  ): Promise<AepGeneratedBundle> {
    return buildDeterministicSyntheticDraft(request);
  }
}
