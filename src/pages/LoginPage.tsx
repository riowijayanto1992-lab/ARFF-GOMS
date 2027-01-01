import { useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { ARFFLogo } from '../components/ARFFLogo.tsx';
import { ArffSageLogo } from '../components/ArffSageLogo.tsx';

const HERO_IMAGE_URL = '/src/assets/images/arff_cgk_station_hero_1797937528603.jpg';
const HERO_IMAGE_WEBP_URL = '/src/assets/images/arff_cgk_station_hero_1797937528603.webp';

export function LoginPage() {
  const { loginWithGoogle, backendSessionError } = useAuth();

  const [imgFailed, setImgFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitLockRef = useRef(false);

  const handleGoogleLogin = async () => {
    if (submitLockRef.current || busy) return;
    submitLockRef.current = true;
    setError(null);
    setBusy(true);

    try {
      await loginWithGoogle();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Sistem sedang mengalami gangguan. Silakan coba beberapa saat lagi.'
      );
    } finally {
      submitLockRef.current = false;
      setBusy(false);
    }
  };

  return (
    <main className="grid min-h-screen grid-cols-1 bg-[#F5F7FA] lg:grid-cols-12">
      {/* Visual panel — preserved corporate aviation identity */}
      <div className="relative hidden overflow-hidden bg-[var(--color-brand-primary)] lg:col-span-6 lg:block xl:col-span-7">
        {!imgFailed ? (
          <picture>
            <source srcSet={HERO_IMAGE_WEBP_URL} type="image/webp" />
            <img
              src={HERO_IMAGE_URL}
              alt="Stasiun dan armada ARFF Bandara Internasional Soekarno-Hatta"
              referrerPolicy="no-referrer"
              decoding="async"
              fetchPriority="high"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          </picture>
        ) : null}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[var(--color-brand-primary-deep)]/95 via-[var(--color-brand-primary)]/72 to-[var(--color-brand-primary)]/40"
        />
      </div>

      {/* Focused single-action Google SSO panel */}
      <section className="flex min-h-screen flex-col items-center justify-center bg-white px-6 py-10 sm:px-12 lg:col-span-6 lg:px-16 xl:col-span-5">
        <div className="w-full max-w-sm text-center">
          <div className="flex justify-center">
            <ARFFLogo className="h-20 sm:h-24" />
          </div>

          <h1 className="sr-only">ARFF SAGE</h1>
          <div className="mt-5 flex justify-center">
            <ArffSageLogo
              variant="light"
              eager
              className="h-[68px] sm:h-[78px] lg:h-[84px]"
            />
          </div>

          <p className="mt-4 text-sm font-medium text-[#164E78]">
            Aircraft Rescue and Fire Fighting
          </p>
          <p className="mt-0.5 text-sm text-[#475467]">
            Soekarno-Hatta International Airport
          </p>

          {(error ?? backendSessionError) && (
            <div
              role="alert"
              aria-live="assertive"
              className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-left text-sm leading-relaxed text-red-800"
            >
              {error ?? backendSessionError}
            </div>
          )}

          <div className="mt-8">
            <button
              type="button"
              onClick={() => void handleGoogleLogin()}
              disabled={busy}
              aria-busy={busy}
              className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-lg border border-[#747775]/40 bg-white px-5 py-3 text-sm font-semibold text-[#1F1F1F] shadow-sm transition-colors hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] disabled:cursor-not-allowed disabled:opacity-65"
            >
              {busy ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin text-[var(--color-brand-primary)]" aria-hidden="true" />
                  <span>Memverifikasi akun Google...</span>
                </>
              ) : (
                <>
                  <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                  <span>Masuk dengan Google</span>
                </>
              )}
            </button>
          </div>

          <p className="mt-6 text-xs leading-relaxed text-[#475467]">
            Akses khusus personel yang terdaftar dan memiliki kewenangan.
          </p>
        </div>
      </section>
    </main>
  );
}
