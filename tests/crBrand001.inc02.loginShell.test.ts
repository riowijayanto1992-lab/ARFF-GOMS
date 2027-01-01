/**
 * CR-BRAND-001 — INC-02: Login Page & Application Shell Branding Tests
 * Local static & structural acceptance checks (USD 0, zero external calls).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.resolve(root, rel), 'utf8');

test('INC02-01: ArffSageLogo uses final INC-01 assets with PNG fallback and no embedded descriptor', () => {
  const src = read('src/components/ArffSageLogo.tsx');
  assert.match(src, /\/assets\/branding\/arff-sage\/arff-sage-horizontal-light\.webp/);
  assert.match(src, /\/assets\/branding\/arff-sage\/arff-sage-horizontal-light\.png/);
  assert.match(src, /\/assets\/branding\/arff-sage\/arff-sage-horizontal-dark\.webp/);
  assert.match(src, /\/assets\/branding\/arff-sage\/arff-sage-horizontal-dark\.png/);
  assert.match(src, /onError=/);
  // Descriptor must NOT be rendered in JSX by the logo component
  assert.ok(
    !/<[a-z][^>]*>[^<]*AI-Powered Knowledge & Document Intelligence Platform/i.test(src),
    'ArffSageLogo must not render the descriptor inside logo markup'
  );
  // Confirm referenced assets actually exist on disk
  for (const rel of [
    'public/assets/branding/arff-sage/arff-sage-horizontal-light.webp',
    'public/assets/branding/arff-sage/arff-sage-horizontal-light.png',
    'public/assets/branding/arff-sage/arff-sage-horizontal-dark.webp',
    'public/assets/branding/arff-sage/arff-sage-horizontal-dark.png',
  ]) {
    assert.ok(fs.existsSync(path.resolve(root, rel)), `Missing final asset: ${rel}`);
  }
});

test('INC02-02: Official ARFFLogo component and corps crest files remain untouched', () => {
  const logoSrc = read('src/components/ARFFLogo.tsx');
  assert.match(logoSrc, /\/assets\/branding\/arff-transparent\.webp/);
  assert.match(logoSrc, /\/assets\/branding\/arff-transparent\.png/);
  assert.match(logoSrc, /Pati Hagni Kapti Rahayu/);
  assert.ok(fs.existsSync(path.resolve(root, 'public/assets/branding/arff-transparent.webp')));
  assert.ok(fs.existsSync(path.resolve(root, 'public/assets/branding/arff-transparent.png')));
  assert.ok(fs.existsSync(path.resolve(root, 'public/assets/branding/arff-official.jpeg')));
});

test('INC02-03: LoginPage applies ARFF SAGE branding and preserves hero background, crest, and SSO error alert', () => {
  const src = read('src/pages/LoginPage.tsx');
  assert.match(src, /ArffSageLogo/);
  assert.match(src, /ARFFLogo/);
  assert.match(src, /arff_cgk_station_hero_1797937528603\.webp/);
  assert.match(src, /arff_cgk_station_hero_1797937528603\.jpg/);
  assert.match(src, /backendSessionError/);
  assert.match(src, /Masuk dengan Google/);
  assert.match(src, /<h1 className="sr-only">ARFF SAGE<\/h1>/);
  assert.ok(!/ARFF\s*<span[^>]*>CORE<\/span>/.test(src), 'LoginPage must not show ARFF CORE heading');
  assert.ok(
    !/AI-Powered Knowledge/i.test(src),
    'LoginPage must not attach descriptor text next to the logo'
  );
  // Responsive height classes for smartphone / tablet / desktop
  assert.match(src, /h-\[68px\] sm:h-\[78px\] lg:h-\[84px\]/);
});

test('INC02-04: AppShell applies ARFF SAGE branding in header, mobile sidebar, footer, and default title while preserving layout and navigation', () => {
  const src = read('src/components/AppShell.tsx');
  assert.match(src, /ArffSageLogo/);
  assert.match(src, /ARFFLogo/);
  assert.match(src, /ROUTE_TITLES\[currentRoute\] \?\? 'ARFF SAGE'/);
  assert.match(src, /variant="header-plate"/);
  assert.match(src, /From Scrolling to Learning/);
  // Preserved legacy navigation & route wiring
  assert.match(src, /'\/dashboard': 'Dasbor Utama'/);
  assert.match(src, /'\/modules\/exercise-management': 'Manajemen Latihan Darurat'/);
  assert.match(src, /'\/modules\/safety-risk-management': 'Keselamatan & Manajemen Risiko'/);
  assert.match(src, /'\/modules\/regulatory-knowledge': 'Regulasi & Pustaka Pengetahuan'/);
  assert.match(src, /'\/modules\/budget-planning': 'Anggaran & Perencanaan Operasional'/);
  assert.match(src, /'\/modules\/readiness-compliance': 'Audit Kesiapsiagaan & Kepatuhan'/);
  assert.match(src, /resolveActiveAirportBreadcrumb\(user\?\.activeAirportCode\)/);
  assert.ok(!/ARFF\s*<span[^>]*>CORE<\/span>/.test(src), 'AppShell must not display ARFF CORE wordmark');
  assert.ok(!/ARFF CORE/.test(src), 'AppShell must not retain visible ARFF CORE text');
  assert.ok(
    !/AI-Powered Knowledge/i.test(src),
    'AppShell must not attach descriptor text to header/sidebar/footer logo'
  );
  // Responsive header logo sizing across breakpoints
  assert.match(src, /h-\[30px\] sm:h-\[38px\] lg:h-\[48px\] xl:h-\[52px\]/);
});

test('INC02-05: App.tsx loading splash uses ARFF SAGE logo without altering route or auth logic', () => {
  const src = read('src/App.tsx');
  assert.match(src, /ArffSageLogo/);
  assert.match(src, /ARFFLogo/);
  assert.match(src, /Memuat konfigurasi ARFF SAGE\.\.\./);
  assert.ok(!/Memuat konfigurasi ARFF CORE/.test(src));
  assert.match(src, /DashboardPage/);
  assert.match(src, /LoginPage/);
  assert.match(src, /ProfilePage/);
  assert.match(src, /RoleManagementPage/);
});

test('INC02-06: index.html configures ARFF SAGE title, meta tags, theme-color, favicons, and manifest link', () => {
  const html = read('index.html');
  assert.match(html, /<title>ARFF SAGE \| Soekarno-Hatta International Airport<\/title>/);
  assert.match(html, /<meta name="theme-color" content="#0B1F3A" \/>/);
  assert.match(html, /<link rel="manifest" href="\/manifest\.webmanifest" \/>/);
  assert.match(html, /\/assets\/branding\/arff-sage\/arff-sage-favicon\.svg/);
  assert.match(html, /\/assets\/branding\/arff-sage\/arff-sage-favicon\.ico/);
  assert.match(html, /\/assets\/branding\/arff-sage\/arff-sage-favicon-32x32\.png/);
  assert.match(html, /\/assets\/branding\/arff-sage\/arff-sage-favicon-48x48\.png/);
  assert.match(html, /\/assets\/branding\/arff-sage\/arff-sage-pwa-192x192\.png/);
  assert.match(html, /\/assets\/branding\/arff-sage\/arff-sage-pwa-512x512\.png/);
  assert.match(html, /\/assets\/branding\/arff-sage\/arff-sage-apple-touch-icon-180x180\.png/);
  assert.match(html, /property="og:title" content="ARFF SAGE \| Soekarno-Hatta International Airport"/);
  assert.match(html, /name="twitter:title" content="ARFF SAGE \| Soekarno-Hatta International Airport"/);
  assert.ok(!/<title>ARFF CORE/.test(html));
  // Ensure no service worker registration was introduced
  assert.ok(!/serviceWorker\.register/i.test(html));
});

test('INC02-07: PWA manifest.webmanifest defines ARFF SAGE identity with valid INC-01 icons and no service worker', () => {
  const raw = read('public/manifest.webmanifest');
  const manifest = JSON.parse(raw) as {
    name: string;
    short_name: string;
    theme_color: string;
    background_color: string;
    display: string;
    icons: Array<{ src: string; sizes: string; purpose: string }>;
  };
  assert.match(manifest.name, /^ARFF SAGE/);
  assert.equal(manifest.short_name, 'ARFF SAGE');
  assert.equal(manifest.theme_color, '#0B1F3A');
  assert.equal(manifest.background_color, '#0B1F3A');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.length >= 4);
  for (const icon of manifest.icons) {
    assert.ok(icon.src.startsWith('/assets/branding/arff-sage/arff-sage-pwa-'));
    assert.ok(fs.existsSync(path.resolve(root, 'public', icon.src.replace(/^\//, ''))));
  }
  assert.ok(!fs.existsSync(path.resolve(root, 'public/sw.js')));
  assert.ok(!fs.existsSync(path.resolve(root, 'public/service-worker.js')));
});

test('INC02-08: Legacy metadata.json platform identifier remains preserved for CR001-05 compatibility', () => {
  const meta = JSON.parse(read('metadata.json')) as { name: string; majorCapabilities: string[] };
  assert.equal(meta.name, 'ARFF CORE');
  assert.ok(meta.majorCapabilities.includes('MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API'));
});

test('INC02-09: No new service worker registration or unauthorized placeholder usage in active shell', () => {
  const login = read('src/pages/LoginPage.tsx');
  const shell = read('src/components/AppShell.tsx');
  const app = read('src/App.tsx');
  const comp = read('src/components/ArffSageLogo.tsx');
  for (const src of [login, shell, app, comp]) {
    assert.ok(!/sage-placeholders/.test(src), 'Active UI must not reference archived placeholders');
    assert.ok(!/serviceWorker\.register/i.test(src), 'No new service worker registration allowed');
  }
});
