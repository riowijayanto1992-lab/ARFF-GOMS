/**
 * CR-BRAND-001 — INC-03 ADDENDUM-02 + INC-04 Verification Tests
 * Confirms hero digital clock removal, top-right header WIB clock preservation,
 * 31 final brand assets integrity, Corporate Teal (#006573) tokens, zero descriptor
 * tagline embedded in logo assets, 5 canonical domains, PWA/favicon identity,
 * legacy metadata.json preservation, and SDR isolation (USD 0, read-only).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.resolve(root, rel), 'utf8');

test('INC04-01: ADDENDUM-02 removes hero digital clock, WAKTU LOKAL, and WIB labels from DashboardPage', () => {
  const dash = read('src/pages/DashboardPage.tsx');
  assert.ok(!/Waktu Lokal/i.test(dash), 'Hero banner must not render WAKTU LOKAL label');
  assert.ok(!/clockLabel/.test(dash), 'Unused hero clockLabel must be removed');
  assert.ok(!/text-\[#00C8C8\]/.test(dash), 'Large cyan hero clock span must be removed');
  // Preserve greeting, user name, role, date, hero photo, and Corporate Teal overlay
  assert.match(dash, /\{wibSnapshot\.greeting\}, \{user\.displayName\}/);
  assert.match(dash, /\{wibSnapshot\.dateLabel\}/);
  assert.match(dash, /\{user\.roleName\}/);
  assert.match(dash, /arff_core_hero_landscape_1798102197335\.webp/);
  assert.match(dash, /from-\[var\(--color-brand-primary-deep\)\]/);
  assert.match(dash, /via-\[var\(--color-brand-primary\)\]/);
});

test('INC04-02: AppShell retains top-right header WIB clock and date plus clean Corporate Teal shell', () => {
  const shell = read('src/components/AppShell.tsx');
  assert.match(shell, /aria-label="Tanggal dan waktu saat ini dalam zona waktu WIB"/);
  assert.match(shell, /\{dateLabel\}/);
  assert.match(shell, /\{timeLabel\} WIB/);
  assert.match(shell, /bg-\[var\(--color-brand-primary\)\]/);
  assert.match(shell, /bg-white text-\[#101828\]/);
  assert.match(shell, /bg-\[#F5F7FA\]/);
});

test('INC04-03: All 31 final ARFF SAGE brand assets exist, SVGs are well-formed, and zero descriptor text is embedded', () => {
  const assetDir = path.resolve(root, 'public/assets/branding/arff-sage');
  const entries = fs.readdirSync(assetDir).filter((f) => fs.statSync(path.join(assetDir, f)).isFile());
  assert.equal(entries.length, 31, `Expected exactly 31 final brand assets, found ${entries.length}`);

  const forbidden = /AI-Powered Knowledge|Document Intelligence Platform/i;
  for (const file of entries) {
    const full = path.join(assetDir, file);
    const stat = fs.statSync(full);
    assert.ok(stat.size > 0, `${file} must not be empty`);
    if (file.endsWith('.svg')) {
      const svg = fs.readFileSync(full, 'utf8');
      assert.match(svg, /^<\?xml|<svg/, `${file} must be a valid SVG header`);
      assert.match(svg, /<\/svg>\s*$/, `${file} must close </svg>`);
      assert.ok(!forbidden.test(svg), `${file} must not embed descriptor tagline`);
    }
  }
  const logoCompNoComments = read('src/components/ArffSageLogo.tsx').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.ok(!forbidden.test(logoCompNoComments), 'ArffSageLogo rendered code must not embed descriptor tagline');
});

test('INC04-04: Browser title, favicon, metadata, and static PWA manifest align with ARFF SAGE without service worker', () => {
  const html = read('index.html');
  assert.match(html, /<title>ARFF SAGE\s*\|/);
  assert.match(html, /manifest\.webmanifest/);
  assert.match(html, /arff-sage\/arff-sage-favicon/);
  const manifest = JSON.parse(read('public/manifest.webmanifest')) as {
    name: string;
    short_name: string;
    theme_color: string;
    icons: Array<{ src: string; sizes: string; purpose?: string }>;
  };
  assert.match(manifest.name, /^ARFF SAGE/);
  assert.equal(manifest.short_name, 'ARFF SAGE');
  assert.ok(manifest.icons.length >= 2, 'PWA manifest must declare icons');
  for (const icon of manifest.icons) {
    const iconPath = path.resolve(root, 'public', icon.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(iconPath), `Manifest icon missing: ${icon.src}`);
  }
  assert.ok(!fs.existsSync(path.resolve(root, 'public/sw.js')), 'No new service worker allowed');
});

test('INC04-05: Active pages preserve five domains, Corporate Teal tokens, zero user-facing ARFF CORE, and metadata.json frozen', () => {
  const shell = read('src/components/AppShell.tsx');
  const expectedDomains = [
    'Manajemen Latihan Darurat',
    'Keselamatan & Manajemen Risiko',
    'Regulasi & Pustaka Pengetahuan',
    'Anggaran & Perencanaan Operasional',
    'Audit Kesiapsiagaan & Kepatuhan',
  ];
  for (const domain of expectedDomains) {
    assert.ok(shell.includes(domain), `Missing canonical domain: ${domain}`);
  }
  const meta = JSON.parse(read('metadata.json')) as { name: string };
  assert.equal(meta.name, 'ARFF CORE');

  const css = read('src/index.css');
  assert.match(css, /--color-brand-primary:\s*#006573/);

  const app = read('src/App.tsx');
  assert.ok(!/SdrRegulatoryPreview|SdrUpdateCenterPreview|SdrKnowledgeFeedPreview|SdrAiEnginePreview/.test(app));

  // Verify official ARFF corps crest files remain intact
  for (const crest of [
    'public/assets/branding/arff-transparent.webp',
    'public/assets/branding/arff-transparent.png',
    'public/assets/branding/arff-official.jpeg',
  ]) {
    assert.ok(fs.existsSync(path.resolve(root, crest)), `Missing official ARFF crest: ${crest}`);
  }
});

test('INC04-06: Active UI modules and reports contain zero leftover user-facing ARFF CORE brand copy', () => {
  const activeUiFiles = [
    'index.html',
    'src/App.tsx',
    'src/components/AppShell.tsx',
    'src/components/ArffSageLogo.tsx',
    'src/components/ConfirmDialog.tsx',
    'src/components/DashboardCharts.tsx',
    'src/components/LoadingSkeleton.tsx',
    'src/components/RbacMatrixSection.tsx',
    'src/pages/LoginPage.tsx',
    'src/pages/DashboardPage.tsx',
    'src/pages/ProfilePage.tsx',
    'src/pages/RoleManagementPage.tsx',
    'src/pages/UserManagementPage.tsx',
    'src/pages/SystemSettingsPage.tsx',
    'src/pages/AuditTrailPage.tsx',
    'src/pages/DocumentManagementPage.tsx',
    'src/pages/ExerciseManagementPage.tsx',
    'src/pages/KnowledgePlatformPage.tsx',
    'src/pages/knowledge/KnowledgeAssistantTab.tsx',
    'src/pages/knowledge/RegulatoryComparisonTab.tsx',
    'src/pages/knowledge/RegisterRegulatoryModal.tsx',
  ];
  for (const rel of activeUiFiles) {
    if (!fs.existsSync(path.resolve(root, rel))) continue;
    const content = read(rel);
    assert.ok(!/ARFF CORE/.test(content), `${rel} still contains user-facing ARFF CORE`);
  }
});
