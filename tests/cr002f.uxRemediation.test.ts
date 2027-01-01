/**
 * ARFF CORE — CR-002F Phase 3 Focused UX Remediation Tests
 * (UXR-001..UXR-010).
 *
 * Verifies P0–P1 scoped items UX-01 through UX-05 only:
 * - UX-01: Mandatory explicit bypass confirmation dialog + checkbox (no silent allowBypass = true)
 * - UX-02: Format-aware citation locator (PDF Hal. N, DOCX structural only, PPTX Slide N)
 * - UX-03: Dynamic breadcrumb airport code (no hardcoded literal CGK)
 * - UX-04: Explicit HISTORIS badge & disclosure for historical statuses
 * - UX-05: Fail-closed Confidentiality & 5-dimension status visibility in DM & SOP
 *
 * Note: Live browser visual screenshot verification remains NOT TESTED (no Chromium/Playwright).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  formatCitationLocation,
  isHistoricalSourceStatus,
  resolveActiveAirportBreadcrumb,
  resolveConfidentialityDisplay,
} from '../src/utils/sourceLocator.ts';

function readText(relPath: string): string {
  return fs.readFileSync(path.resolve(relPath), 'utf8');
}

describe('CR-002F Phase 3 — Focused UX Remediation UX-01..UX-05 (UXR-001..010)', () => {
  it('UXR-001 (UX-01): removes direct silent allowBypass=true button clicks and requires ConfirmDialog + acknowledgement checkbox', () => {
    const kpp = readText('src/pages/KnowledgePlatformPage.tsx');
    // No direct inline button invoking handleProcess(..., true)
    assert.equal(kpp.includes("handleProcess('regulatory', d.documentId, true)"), false);
    assert.equal(kpp.includes("handleProcess('sop', s.sopId, true)"), false);
    // Explicit warning label & mandatory confirmation dialog
    assert.ok(kpp.includes('Indeks Darurat (Bypass)'));
    assert.ok(kpp.includes('Konfirmasi Indeks Darurat (Bypass Keamanan)'));
    assert.ok(kpp.includes('confirmDisabled={!bypassAcknowledged}'));
    assert.ok(kpp.includes('bypassAcknowledged'));
  });

  it('UXR-002 (UX-01): ConfirmDialog enforces confirmDisabled prop alongside busy', () => {
    const dlg = readText('src/components/ConfirmDialog.tsx');
    assert.ok(dlg.includes('confirmDisabled?: boolean;'));
    assert.ok(dlg.includes('disabled={busy || confirmDisabled}'));
  });

  it('UXR-003 (UX-02): formats PDF pages as Hal. N and handles missing page safely', () => {
    assert.deepEqual(
      formatCitationLocation({ format: 'pdf', page: 7 }),
      { label: 'Hal. 7', detectedFormat: 'pdf', hasPhysicalPage: true }
    );
    assert.deepEqual(
      formatCitationLocation({ format: 'pdf', page: 0 }),
      { label: 'Lokasi halaman belum tersedia', detectedFormat: 'pdf', hasPhysicalPage: false }
    );
    assert.deepEqual(
      formatCitationLocation({ page: null }),
      { label: 'Lokasi halaman belum tersedia', detectedFormat: 'unknown', hasPhysicalPage: false }
    );
  });

  it('UXR-004 (UX-02): never fabricates Hal. N page numbers for DOCX structural locators', () => {
    const res1 = formatCitationLocation({
      originalFileName: 'SOP_ARFF.docx',
      page: 3,
      sectionPath: '2.1',
      paragraphIndex: 4,
    });
    assert.equal(res1.detectedFormat, 'docx');
    assert.equal(res1.hasPhysicalPage, false);
    assert.equal(res1.label.includes('Hal.'), false);
    assert.equal(res1.label, 'Bagian 2.1 · Paragraf 5 (DOCX)');

    const res2 = formatCitationLocation({
      sourceReference: 'word/document.xml#t0',
      page: 12,
      tableIndex: 0,
    });
    assert.equal(res2.label.includes('Hal.'), false);
    assert.equal(res2.label, 'Tabel 1 (DOCX)');

    const res3 = formatCitationLocation({ format: 'docx', page: 9 });
    assert.equal(res3.label, 'Locator struktural (DOCX)');
  });

  it('UXR-005 (UX-02): formats PPTX citations as Slide N with speaker-note disclosure and never Hal. N', () => {
    const slide = formatCitationLocation({ format: 'pptx', slideNumber: 4, page: 4 });
    assert.equal(slide.detectedFormat, 'pptx');
    assert.equal(slide.hasPhysicalPage, false);
    assert.equal(slide.label, 'Slide 4');

    const note = formatCitationLocation({
      sourceReference: 'ppt/notesSlides/notesSlide2.xml#sp-3',
      slideNumber: 2,
      isSpeakerNote: true,
    });
    assert.equal(note.label, 'Slide 2 (Catatan Pembicara)');
    assert.equal(note.label.includes('Hal.'), false);
  });

  it('UXR-006 (UX-02): verifies KnowledgePlatformPage and KnowledgeAssistantTab no longer emit unconditional Hal. {page}', () => {
    const kpp = readText('src/pages/KnowledgePlatformPage.tsx');
    const kat = readText('src/pages/knowledge/KnowledgeAssistantTab.tsx');
    assert.equal(kpp.includes('Hal. {hit.page}'), false);
    assert.equal(kat.includes('Hal. {cit.page}'), false);
    assert.equal(kat.includes('{selectedCitation.page}'), false);
    assert.ok(kpp.includes('formatCitationLocation('));
    assert.ok(kat.includes('formatCitationLocation('));
  });

  it('UXR-007 (UX-03): resolves dynamic activeAirportCode in AppShell breadcrumb', () => {
    assert.equal(resolveActiveAirportBreadcrumb('SUB'), 'SUB');
    assert.equal(resolveActiveAirportBreadcrumb(' dps '), 'DPS');
    assert.equal(resolveActiveAirportBreadcrumb(null), 'CGK');
    assert.equal(resolveActiveAirportBreadcrumb(''), 'CGK');

    const shell = readText('src/components/AppShell.tsx');
    assert.ok(shell.includes('resolveActiveAirportBreadcrumb(user?.activeAirportCode)'));
    assert.equal(/<span[^>]*>\s*CGK\s*<\/span>/.test(shell), false);
  });

  it('UXR-008 (UX-04): enforces explicit HISTORIS classification and badges on search & citation UI', () => {
    assert.equal(isHistoricalSourceStatus('SUPERSEDED'), true);
    assert.equal(isHistoricalSourceStatus('REVOKED'), true);
    assert.equal(isHistoricalSourceStatus('EXPIRED'), true);
    assert.equal(isHistoricalSourceStatus('ARCHIVED'), true);
    assert.equal(isHistoricalSourceStatus('PUBLISHED', true), true);
    assert.equal(isHistoricalSourceStatus('PUBLISHED', false), false);
    assert.equal(isHistoricalSourceStatus('ACTIVE'), false);

    const kpp = readText('src/pages/KnowledgePlatformPage.tsx');
    const kat = readText('src/pages/knowledge/KnowledgeAssistantTab.tsx');
    assert.ok(kpp.includes('HISTORIS · ${regulatoryStatusLabel(hit.status)}'));
    assert.ok(kat.includes('HISTORIS · ${regulatoryStatusLabel(cit.docStatus)}'));
    assert.ok(kat.includes('SUMBER HISTORIS'));
  });

  it('UXR-009 (UX-05): resolves confidentiality fail-closed (never widening null/undefined to L1_PUBLIC)', () => {
    const unclassified = resolveConfidentialityDisplay({});
    assert.equal(unclassified.tone, 'warning');
    assert.equal(unclassified.isRestrictedEffective, false);
    assert.equal(unclassified.label.toLowerCase().includes('publik'), false);

    const restricted = resolveConfidentialityDisplay({ confidentialityLevel: 'L4_CONFIDENTIAL' });
    assert.equal(restricted.tone, 'danger');
    assert.equal(restricted.isRestrictedEffective, true);

    const restrictedFlag = resolveConfidentialityDisplay({ isRestricted: true });
    assert.equal(restrictedFlag.tone, 'danger');
    assert.equal(restrictedFlag.isRestrictedEffective, true);

    const internal = resolveConfidentialityDisplay({ confidentialityLevel: 'L2_INTERNAL' });
    assert.equal(internal.tone, 'neutral');
    assert.equal(internal.isRestrictedEffective, false);
  });

  it('UXR-010 (UX-05): verifies DM table, SOP table, and SOP drawer render confidentiality & 5-dimension status while keeping PPTX upload disabled', () => {
    const dm = readText('src/pages/DocumentManagementPage.tsx');
    const kpp = readText('src/pages/KnowledgePlatformPage.tsx');

    assert.ok(dm.includes('<th className="px-4 py-3">Kerahasiaan</th>'));
    assert.ok(dm.includes('resolveConfidentialityDisplay('));
    // PPTX upload must remain disabled!
    assert.equal(dm.includes('.pptx'), false);
    assert.ok(dm.includes('accept=".pdf,.png,.jpg,.jpeg,.txt,.csv,.docx,.xlsx"'));

    // SOP table & drawer now show Confidentiality + File Security + 5-dimension panel
    assert.ok(kpp.includes('resolveSopFiveDimensions('));
    assert.ok(kpp.includes('const sopConf = resolveConfidentialityDisplay('));
    assert.ok(kpp.includes('Publikasi Pengetahuan'));
    assert.ok(kpp.includes('Keamanan File'));
  });
});
