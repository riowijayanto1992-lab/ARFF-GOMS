# ARFF CORE — CR-STAB-001 Desktop/Mobile Visual UAT Plan

**Status Saat Ini:** **`NOT TESTED — NO LIVE BROWSER TOOL`**  
**Kategori:** **Eksternal/QA Manual (USD 0 — memerlukan browser desktop & mobile nyata; tidak memerlukan biaya tambahan)**.

---

## 1. Viewport & Browser Matrix Target
| Perangkat | Viewport | Browser Target |
|---|---|---|
| Desktop Wide | `1440 × 900` | Chrome / Edge terbaru |
| Desktop Standard | `1280 × 720` | Chrome / Firefox terbaru |
| Tablet Portrait | `768 × 1024` | Safari / Chrome |
| Mobile Standard | `390 × 844` | Safari iOS / Chrome Android |
| Mobile Compact | `360 × 800` | Chrome Android |

## 2. Daftar Skenario Visual Wajib (`QA-VIS-01`)
1. **App Utama — Hero Banner (`DashboardPage.tsx`):**
   - Verifikasi sapaan dinamis zona waktu `Asia/Jakarta` (Pagi `04.00–10.59`, Siang `11.00–14.59`, Sore `15.00–17.59`, Malam `18.00–03.59 WIB`).
   - Verifikasi jam digital real-time `HH:mm:ss WIB` warna teal `#00C8C8` tabular monospace (tidak bergetar/geser saat detik berubah), kontras memadai terhadap latar belakang, dan sinkronisasi tanggal saat pergantian hari.
   - Verifikasi responsivitas pada mobile `360px` & `390px` (tanpa clipping atau horizontal scroll).
2. **App Utama — Modul Eksisting & `UX-01..UX-05`:**
   - Login, Dashboard, Documents (termasuk dialog `UX-01` & label pembatasan `UX-05`), Exercise Management (`Jadwal Latihan PKP-PK`, `Skenario AEP`, `Kehadiran Personel`), Knowledge Platform, Audit Trail, System Settings.
3. **Workspace Terpadu (`CR-AEP-001`):**
   - `/aep-workspace-preview.html`: label `SYNTHETIC — EXERCISE ONLY`, sidebar desktop, mobile drawer open/close, iframe launcher menuju 10 pratinjau Inc. 02–11.
4. **Grafik Pure SVG Intelligence:**
   - `/aep-intelligence-preview.html`: rendering tajam di layar Retina/mobile, tidak ada label tumpang-tindih, badge `NO DATA` tampil tegas untuk metrik tanpa sumber.
5. **Print-Ready `A4` AAR:**
   - `/aep-aar-preview.html`: jalankan **Print Preview `A4`** (portrait), verifikasi margin, pemotongan halaman (page-break), keterbacaan tabel, serta watermark `SYNTHETIC — EXERCISE ONLY`.
6. **Aksesibilitas Dasar (terkait `UX-06..11`):**
   - Navigasi keyboard `Tab`/`Escape` pada modal, fokus terlihat, kontras warna WCAG AA.

## 3. Format Bukti Penutupan (`Pass Criteria`)
Setiap skenario wajib disertai:
- Screenshot desktop (`1440px`) dan mobile (`390px`).
- Hasil `PASS`/`FAIL`/`ISSUE` per skenario dengan identitas penguji, tanggal, versi browser, dan commit/checksum manifest yang diuji.
- Defect log bila ada isu visual P1/P2 (mis. overflow, kontras rendah, page-break rusak).

**Blocker `QA-VIS-01` tetap `NOT TESTED` sampai bukti screenshot & sign-off QA nyata diterima.**
