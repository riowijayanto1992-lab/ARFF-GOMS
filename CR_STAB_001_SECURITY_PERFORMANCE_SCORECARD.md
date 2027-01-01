# ARFF CORE — CR-STAB-001
## SECURITY & PERFORMANCE SCORECARD (FINAL INC. 07)

| Kategori | Dimensi | Hasil Aktual / Bukti | Status |
|---|---|---|---|
| **Keamanan Aplikasi** | `SEC-BYPASS-01..05` | Remediasi fail-closed + negative tests lulus (`819/819 PASS`) | **PASS (Non-Prod)** |
| **Keamanan Aplikasi** | AuthN Google SSO, RBAC, SoD, Airport Scope, `L1–L4` | Fail-closed, server-side enforced, no prod in-memory fallback | **PASS (Non-Prod)** |
| **Keamanan Aplikasi** | Dangerous HTML / Eval (`src/`) | `0` temuan (`dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `new Function`) | **PASS** |
| **Keamanan Web** | API CSP (`/api/*`) | Enforcing: `default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'` | **PASS** |
| **Keamanan Web** | HTML CSP (SPA) | Masih `Content-Security-Policy-Report-Only`; `80+` inline `style={{}}` | **`OPEN / NOT TESTED`** |
| **Keamanan Storage** | `storage.rules` | Draf lokal diperkeras; **belum dipublikasikan** | **`BLOCKED`** |
| **Keamanan Dokumen** | Malware Scanner & OS Sandbox | `productionSandboxReady: false`; scanner sintetis dilarang produksi | **`BLOCKED`** |
| **Dependency Security** | `bun audit --json` | **`1 moderate`** (`minimatch@11.0.21`, `GHSA-p9q2-3w37-w9wr`, dev-tooling only via `eslint@10.17.0`) | **`CONDITIONAL / OPEN`** |
| **Performa Build** | Main Entry (`NODE_ENV=production`) | **`35.23 kB`** (`35,233 B`, gz `11.37 kB`) — turun **-97.7%** dari `1,559.26 kB` | **PASS** |
| **Performa Build** | Total Eager JS (6 file) | **`376.46 kB`** (`376,464 B`, gz `116.58 kB`) — target `< 500 kB` | **PASS** |
| **Performa Build** | Total Eager JS + CSS (7 file) | **`441.69 kB`** (`441,690 B`, gz `129.03 kB`) — target `< 500 kB` (`58.31 kB` headroom) | **PASS** |
| **Performa Build** | Lazy Isolation Firestore/Storage | `firebase-data` (`343.41 kB`) & `dataService` (`190.97 kB`) di `index.html`: **`false`** | **PASS** |
| **Performa Asset** | Hero Login WebP | `789,407 B` JPG → **`88,822 B`** WebP (**-88.7%**, `<picture>` fallback intact) | **PASS** |
| **Performa Build** | Vite Chunks & Warnings | `27` JS chunks, `0` chunk warning (`2.00s`) | **PASS** |
| **Performa Browser** | Lighthouse / CWV (`LCP`, `INP`, `CLS`, `FCP`, `TTFB`) | Tidak ada browser binary di runtime | **`NOT TESTED`** |
| **Visual UAT** | Desktop / Tablet / Mobile / AAR A4 Print | Checklist manual 26 butir tersedia | **`NOT TESTED`** |
| **Kualitas Kode** | Regresi Penuh (`--test-concurrency=1`) | **`819/819 PASS`**, `26 suites`, `0 fail`, `0 cancelled`, `0 skipped` (`135.15s`) | **PASS** |
| **Kualitas Kode** | TypeScript (`tsc --noEmit`) | `0` error | **PASS** |
