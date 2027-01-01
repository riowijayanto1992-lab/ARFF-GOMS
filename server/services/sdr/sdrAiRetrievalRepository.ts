/**
 * ARFF CORE — CR-SDR-001 (SDR-04)
 * Isolated AI Engine Query & Citation History Repository (In-Memory Adapter Only).
 *
 * Zero live Firestore mutations · Atomic snapshot/restore for audit-failure rollback.
 */
import type { SdrAiStructuredAnswer } from '../../../shared/sdrAiEngine.ts';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface SdrAiRepoSnapshot {
  answers: Map<string, SdrAiStructuredAnswer>;
}

export interface SdrAiRetrievalRepository {
  findAnswerById(answerId: string): SdrAiStructuredAnswer | null;
  findAllAnswers(): SdrAiStructuredAnswer[];
  saveAnswer(answer: SdrAiStructuredAnswer): void;
  createSnapshot(): SdrAiRepoSnapshot;
  restoreSnapshot(snapshot: SdrAiRepoSnapshot): void;
}

export class InMemorySdrAiRetrievalRepository implements SdrAiRetrievalRepository {
  private readonly answers = new Map<string, SdrAiStructuredAnswer>();

  public findAnswerById(answerId: string): SdrAiStructuredAnswer | null {
    const found = this.answers.get(answerId);
    return found ? clone(found) : null;
  }

  public findAllAnswers(): SdrAiStructuredAnswer[] {
    return Array.from(this.answers.values()).map((a) => clone(a));
  }

  public saveAnswer(answer: SdrAiStructuredAnswer): void {
    this.answers.set(answer.answerId, clone(answer));
  }

  public createSnapshot(): SdrAiRepoSnapshot {
    const out = new Map<string, SdrAiStructuredAnswer>();
    for (const [k, v] of this.answers.entries()) out.set(k, clone(v));
    return { answers: out };
  }

  public restoreSnapshot(snapshot: SdrAiRepoSnapshot): void {
    this.answers.clear();
    for (const [k, v] of snapshot.answers.entries()) this.answers.set(k, clone(v));
  }
}
