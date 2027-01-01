/**
 * CR-BRAND-001 — INC-03: Dashboard & Module Branding + INC-02 ADDENDUM-01 Corporate Teal Theme Tests
 * Local static & WCAG AA contrast verification (USD 0, zero external calls).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.resolve(root, rel), 'utf8');

function relativeLuminance(hex: string): number {
  const channels = hex
    .replace('#', '')
    .match(/.{2}/g)!
    .map((c) => parseInt(c, 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test('INC03-01: Centralized Corporate Teal (#006573) theme tokens exist in src/index.css', () => {
  const css = read('src/index.css');
  assert.match(css, /--color-brand-primary:\s*#006573/);
  assert.match(css, /--color-brand-primary-hover:\s*#004E59/);
  assert.match(css, /--color-brand-primary-surface:\s*#005561/);
  assert.match(css, /--color-brand-primary-deep:\s*#003F48/);
  assert.match(css, /--color-brand-primary-soft:\s*#E6F4F5/);
  assert.match(css, /--color-brand-accent-light:\s*#B2F5EA/);
  // White sidebar and light gray main canvas preserved
  assert.match(css, /--color-surface-main:\s*#F5F7FA/);
  assert.match(css, /--color-surface-sidebar:\s*#FFFFFF/);
  assert.match(css, /outline:\s*2px solid var\(--color-brand-primary\)/);
});

test('INC03-02: Corporate Teal theme tokens meet WCAG AA contrast (>= 4.5:1) for normal text', () => {
  assert.ok(contrastRatio('#FFFFFF', '#006573') >= 4.5, 'White on #006573 must be >= 4.5:1');
  assert.ok(contrastRatio('#FFFFFF', '#004E59') >= 7.0, 'White on #004E59 must be >= 7.0:1 (AAA)');
  assert.ok(contrastRatio('#FFFFFF', '#005561') >= 7.0, 'White on #005561 must be >= 7.0:1 (AAA)');
  assert.ok(contrastRatio('#006573', '#FFFFFF') >= 4.5, '#006573 on White must be >= 4.5:1');
  assert.ok(contrastRatio('#006573', '#F5F7FA') >= 4.5, '#006573 on #F5F7FA must be >= 4.5:1');
  assert.ok(contrastRatio('#006573', '#E6F4F5') >= 4.5, '#006573 on #E6F4F5 must be >= 4.5:1');
  assert.ok(contrastRatio('#B2F5EA', '#006573') >= 4.5, '#B2F5EA on #006573 must be >= 4.5:1');
});

test('INC03-03: AppShell header uses Corporate Teal primary token while preserving white sidebar and light gray canvas', () => {
  const shell = read('src/components/AppShell.tsx');
  assert.match(shell, /bg-\[var\(--color-brand-primary\)\]/);
  assert.match(shell, /text-\[var\(--color-brand-accent-light\)\]/);
  assert.match(shell, /bg-\[#F5F7FA\]/);
  assert.match(shell, /bg-white text-\[#101828\]/);
  assert.ok(!/bg-\[#0B1F3A\]/.test(shell), 'AppShell must not hardcode legacy #0B1F3A background');
  // Five canonical domains preserved in navigation
  assert.match(shell, /'\/dashboard': 'Dasbor Utama'/);
  assert.match(shell, /'\/modules\/exercise-management': 'Manajemen Latihan Darurat'/);
  assert.match(shell, /'\/modules\/safety-risk-management': 'Keselamatan & Manajemen Risiko'/);
  assert.match(shell, /'\/modules\/regulatory-knowledge': 'Regulasi & Pustaka Pengetahuan'/);
  assert.match(shell, /'\/modules\/budget-planning': 'Anggaran & Perencanaan Operasional'/);
  assert.match(shell, /'\/modules\/readiness-compliance': 'Audit Kesiapsiagaan & Kepatuhan'/);
});

test('INC03-04: LoginPage applies Corporate Teal hero overlay and focus ring while preserving hero photo and crest', () => {
  const login = read('src/pages/LoginPage.tsx');
  assert.match(login, /bg-\[var\(--color-brand-primary\)\]/);
  assert.match(login, /from-\[var\(--color-brand-primary-deep\)\]\/95/);
  assert.match(login, /arff_cgk_station_hero_1797937528603\.webp/);
  assert.match(login, /ARFFLogo/);
  assert.match(login, /ArffSageLogo/);
  assert.ok(!/#0B1F3A/.test(login), 'LoginPage must not hardcode legacy #0B1F3A');
});

test('INC03-05: DashboardPage uses Corporate Teal hero overlay, primary buttons, and ARFF SAGE aria-label', () => {
  const dash = read('src/pages/DashboardPage.tsx');
  assert.match(dash, /aria-label="Ringkasan selamat datang ARFF SAGE"/);
  assert.match(dash, /from-\[var\(--color-brand-primary-deep\)\]/);
  assert.match(dash, /bg-\[var\(--color-brand-primary\)\]/);
  assert.match(dash, /hover:bg-\[var\(--color-brand-primary-hover\)\]/);
  assert.match(dash, /text-\[var\(--color-brand-accent-light\)\]/);
  assert.match(dash, /arff_core_hero_landscape_1798102197335\.webp/);
  assert.ok(!/ARFF CORE/.test(dash), 'DashboardPage must not retain user-facing ARFF CORE copy');
});

test('INC03-06: Active modules, dialogs, charts, and loading fallbacks sync ARFF SAGE branding and Corporate Teal buttons', () => {
  const activeFiles = [
    'src/pages/ProfilePage.tsx',
    'src/pages/RoleManagementPage.tsx',
    'src/pages/UserManagementPage.tsx',
    'src/pages/SystemSettingsPage.tsx',
    'src/pages/KnowledgePlatformPage.tsx',
    'src/pages/knowledge/KnowledgeAssistantTab.tsx',
    'src/pages/knowledge/RegulatoryComparisonTab.tsx',
    'src/pages/knowledge/RegisterRegulatoryModal.tsx',
    'src/components/LoadingSkeleton.tsx',
    'src/components/ConfirmDialog.tsx',
    'src/components/RbacMatrixSection.tsx',
  ];
  for (const rel of activeFiles) {
    const src = read(rel);
    assert.ok(!/ARFF CORE/.test(src), `${rel} must not contain active ARFF CORE user-facing copy`);
    assert.ok(!/bg-\[#0B1F3A\]/.test(src), `${rel} must not hardcode legacy bg-[#0B1F3A]`);
  }
  assert.match(read('src/components/DashboardCharts.tsx'), /#006573/);
  assert.match(read('src/pages/SystemSettingsPage.tsx'), /STANDARDS • ANALYSIS • GUIDANCE • EXPERTISE/);
});

test('INC03-07: Isolated SDR modules remain unmounted and legacy metadata.json remains preserved', () => {
  const app = read('src/App.tsx');
  assert.ok(!/SdrRegulatoryPreview|SdrUpdateCenterPreview|SdrKnowledgeFeedPreview|SdrAiEnginePreview/.test(app));
  const meta = JSON.parse(read('metadata.json')) as { name: string };
  assert.equal(meta.name, 'ARFF CORE');
});
