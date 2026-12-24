import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { api, ApiClientError } from '../api/client.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { BrandMark } from '../components/BrandMark.tsx';
import { ErrorBanner } from '../components/ErrorBanner.tsx';

const HERO_IMAGE_URL = '/src/assets/images/arff_cgk_station_hero_1797937528603.jpg';

export function LoginPage() {
  const { status, loginWithGoogle, login } = useAuth();
  const isBootstrap = status?.bootstrapRequired ?? false;

  const [imgFailed, setImgFailed] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [showLocalForm, setShowLocalForm] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleGoogleLogin = async () => {
    setError(null);
    setInfoMessage(null);
    setGoogleBusy(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk menggunakan akun Google.'
      );
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Tidak dapat terhubung ke server autentikasi. Silakan coba lagi.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setBusy(true);
    try {
      const res = await api.auth.requestPasswordReset(email.trim());
      setInfoMessage(res.message);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Gagal mengirim permintaan atur ulang kata sandi.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-white lg:grid-cols-12">
      <div className="relative hidden overflow-hidden bg-slate-900 lg:col-span-6 lg:flex lg:flex-col lg:justify-between xl:col-span-7">
        {!imgFailed ? (
          <img
            src={HERO_IMAGE_URL}
            alt="Stasiun dan armada PKP-PK / ARFF di apron bandar udara internasional saat fajar"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0B1F3A]/95 via-[#0B1F3A]/55 to-[#0B1F3A]/45"
        />

        <div className="relative z-10 flex items-center gap-3.5 p-10">
          <BrandMark className="h-11 w-11 shrink-0" />
          <div className="text-white">
            <p className="font-display text-xl font-extrabold leading-none tracking-[0.06em]">
              ARFF <span className="text-[#00C8C8]">CORE</span>
            </p>
            <p className="mt-1.5 text-[10px] font-semibold tracking-[0.14em] text-slate-200">
              COMMAND • OPERATIONS • RESPONSE • EMERGENCY
            </p>
            <p className="mt-0.5 text-xs text-slate-200/90">
              Integrated Governance &amp; Operational Management Platform
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl p-10 text-white">
          <p className="text-xs font-medium text-slate-200">
            PT Angkasa Pura Indonesia · Divisi ARFF / PKP-PK · Soekarno-Hatta (CGK / WIII)
          </p>
          <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight text-balance xl:text-4xl">
            Pusat Tata Kelola Regulasi dan Pengetahuan ARFF
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-200">
            Platform terintegrasi untuk pengelolaan regulasi, dokumen, standar operasional, dan
            pengetahuan teknis dalam mendukung tata kelola serta profesionalisme Aircraft Rescue
            and Fire Fighting.
          </p>
        </div>
      </div>

      <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:col-span-6 lg:px-16 xl:col-span-5">
        <div className="flex items-center gap-3 lg:hidden">
          <BrandMark className="h-9 w-9 shrink-0" />
          <div className="min-w-0">
            <p className="font-display text-base font-extrabold leading-none tracking-[0.06em] text-[#0B1F3A]">
              ARFF <span className="text-[#008B8B]">CORE</span>
            </p>
            <p className="mt-1 text-[9px] font-semibold leading-tight tracking-[0.11em] text-[#164E78]">
              COMMAND • OPERATIONS • RESPONSE • EMERGENCY
            </p>
            <p className="mt-0.5 text-[11px] text-[#475467]">
              Integrated Governance &amp; Operational Management Platform
            </p>
          </div>
        </div>

        <div className="mx-auto my-auto w-full max-w-md py-8">
          <div className="mb-7">
            <p className="text-xs font-medium text-slate-600">
              Bandar Udara Internasional Soekarno-Hatta · CGK / WIII
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#101828]">
              {showReset
                ? 'Permintaan Atur Ulang Kata Sandi'
                : showLocalForm && isBootstrap
                ? 'Inisialisasi Administrator'
                : 'Masuk ke Sistem'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              {showReset
                ? 'Masukkan email terdaftar Anda untuk mencatat permintaan penetapan ulang kata sandi.'
                : 'Silakan masuk menggunakan akun yang telah terdaftar untuk mengakses layanan ARFF CORE.'}
            </p>
          </div>

          {error && (
            <div className="mb-5">
              <ErrorBanner title="Autentikasi ditolak" message={error} />
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="mb-5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-700"
            >
              {infoMessage}
            </div>
          )}

          {!showReset && (
            <div className="space-y-4">
              <button
                type="button"
                disabled={googleBusy}
                onClick={() => void handleGoogleLogin()}
                className="flex w-full items-center justify-center gap-3 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-50 transition-colors"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                <span>
                  {googleBusy ? 'Menghubungkan akun Google...' : 'Masuk dengan Google'}
                </span>
              </button>

              <div className="flex items-center gap-3 text-xs text-[#667085]">
                <div className="h-px flex-1 bg-[#E2E8F0]" />
                <span>atau</span>
                <div className="h-px flex-1 bg-[#E2E8F0]" />
              </div>

              {!showLocalForm && (
                <button
                  type="button"
                  onClick={() => {
                    setShowLocalForm(true);
                    setError(null);
                  }}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F5F7FA] px-4 py-2.5 text-xs font-semibold text-[#101828] hover:border-[#008B8B]/50 hover:bg-[#E6F8F7] hover:text-[#006B6B] transition-colors"
                >
                  {isBootstrap
                    ? 'Masuk dengan Email dan Kata Sandi (Inisialisasi)'
                    : 'Masuk dengan Email dan Kata Sandi'}
                </button>
              )}

              <p className="text-[11px] leading-relaxed text-[#667085]">
                Akun Google digunakan untuk akses terverifikasi dengan penyimpanan penuh. Akun
                lokal (email dan kata sandi) digunakan sebagai akses alternatif yang disediakan
                administrator.
              </p>
            </div>
          )}

          {showReset ? (
            <form onSubmit={handleResetRequest} className="space-y-4">
              <div>
                <label htmlFor="reset-email" className="block text-sm font-medium text-slate-700">
                  Email Terdaftar
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@cgk.arff.id"
                  className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {busy ? 'Mengirim permintaan...' : 'Catat Permintaan Atur Ulang'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowReset(false);
                  setError(null);
                  setInfoMessage(null);
                }}
                className="w-full text-center text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Kembali ke halaman masuk
              </button>
            </form>
          ) : showLocalForm && isBootstrap ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
              <p className="font-semibold text-amber-950">
                Inisialisasi Administrator Wajib Terverifikasi
              </p>
              <p className="mt-1.5">
                Demi keamanan, pembuatan akun Administrator awal tidak menerima klaim email atau
                peran langsung dari formulir ini. Silakan gunakan tombol{' '}
                <span className="font-semibold">Masuk dengan Google</span> dengan akun pemilik
                yang telah terdaftar.
              </p>
            </div>
          ) : showLocalForm ? (
            <form onSubmit={handleLogin} className="mt-4 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-slate-700">
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@cgk.arff.id"
                  className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
                    Kata Sandi
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowReset(true);
                      setError(null);
                      setInfoMessage(null);
                    }}
                    className="text-xs font-medium text-red-700 hover:text-red-800"
                  >
                    Lupa kata sandi?
                  </button>
                </div>
                <div className="relative mt-1">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full rounded-md border border-slate-300 py-2 pl-3 pr-10 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#164E78] disabled:opacity-50 transition-colors"
              >
                {busy ? 'Memverifikasi akun...' : 'Masuk'}
              </button>
            </form>
          ) : null}
        </div>

        <footer className="border-t border-slate-200 pt-4 text-xs text-slate-500">
          <p>
            ARFF CORE · PT Angkasa Pura Indonesia · Akses terbatas untuk personel terotorisasi.
          </p>
        </footer>
      </div>
    </div>
  );
}
