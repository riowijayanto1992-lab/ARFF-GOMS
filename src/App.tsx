import { lazy, Suspense, useCallback, useState } from 'react';
import type { OperationalModule } from '../shared/types.ts';
import type { KnowledgeTabKey } from './pages/KnowledgePlatformPage.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { ToastProvider } from './context/ToastContext.tsx';
import { ARFFLogo } from './components/ARFFLogo.tsx';
import { ArffSageLogo } from './components/ArffSageLogo.tsx';
import { EmptyState } from './components/EmptyState.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { RoutePageFallback, ShellLoadingFallback } from './components/LoadingSkeleton.tsx';
import { LoginPage } from './pages/LoginPage.tsx';

// Route-based & post-auth lazy chunks (CR-STAB-001 Increment 04)
// Keeps AppShell, Firestore/Storage SDKs, and all operational pages out of the initial boot payload.
const AppShell = lazy(() =>
  import('./components/AppShell.tsx').then((m) => ({ default: m.AppShell }))
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage.tsx').then((m) => ({ default: m.DashboardPage }))
);
const UserManagementPage = lazy(() =>
  import('./pages/UserManagementPage.tsx').then((m) => ({ default: m.UserManagementPage }))
);
const AuditTrailPage = lazy(() =>
  import('./pages/AuditTrailPage.tsx').then((m) => ({ default: m.AuditTrailPage }))
);
const DocumentManagementPage = lazy(() =>
  import('./pages/DocumentManagementPage.tsx').then((m) => ({ default: m.DocumentManagementPage }))
);
const SystemSettingsPage = lazy(() =>
  import('./pages/SystemSettingsPage.tsx').then((m) => ({ default: m.SystemSettingsPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage.tsx').then((m) => ({ default: m.ProfilePage }))
);
const RoleManagementPage = lazy(() =>
  import('./pages/RoleManagementPage.tsx').then((m) => ({ default: m.RoleManagementPage }))
);
const OperationalModulePage = lazy(() =>
  import('./pages/OperationalModulePage.tsx').then((m) => ({ default: m.OperationalModulePage }))
);
const ExerciseManagementPage = lazy(() =>
  import('./pages/ExerciseManagementPage.tsx').then((m) => ({ default: m.ExerciseManagementPage }))
);
const KnowledgePlatformPage = lazy(() =>
  import('./pages/KnowledgePlatformPage.tsx').then((m) => ({ default: m.KnowledgePlatformPage }))
);

const OPERATIONAL_MODULE_MAP: Record<string, OperationalModule> = {
  '/modules/safety-risk-management': {
    code: 'KESELAMATAN_RISIKO',
    route: '/modules/safety-risk-management',
    name: 'Keselamatan & Manajemen Risiko',
    category: 'operational',
    status: 'Planned',
    stage: 'Tahap 2+',
    summary: 'Identifikasi bahaya, penilaian risiko keselamatan (HIRA), dan pemantauan mitigasi.',
    requiredPermission: 'dashboard.read',
  },
  '/modules/budget-planning': {
    code: 'ANGGARAN_RENCANA',
    route: '/modules/budget-planning',
    name: 'Anggaran & Perencanaan Operasional',
    category: 'operational',
    status: 'In Development',
    stage: 'Tahap 2+',
    summary: 'Perencanaan kebutuhan operasional, pemeliharaan armada PKP-PK, dan usulan anggaran.',
    requiredPermission: 'dashboard.read',
  },
  '/modules/readiness-compliance': {
    code: 'KESIAPSIAGAAN_AUDIT',
    route: '/modules/readiness-compliance',
    name: 'Audit Kesiapsiagaan & Kepatuhan',
    category: 'operational',
    status: 'Planned',
    stage: 'Tahap 2+',
    summary: 'Pemeriksaan kesiapsiagaan personel, peralatan, dan kepatuhan regulasi ARFF.',
    requiredPermission: 'dashboard.read',
  },
};

function AccessDenied({ onBack }: { onBack: () => void }) {
  return (
    <EmptyState
      title="Akses halaman ditolak"
      description="Peran Anda tidak memiliki izin untuk membuka halaman ini. Seluruh otorisasi tetap divalidasi oleh sistem keamanan."
      action={
        <button
          type="button"
          onClick={onBack}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Kembali ke Dasbor
        </button>
      }
    />
  );
}

function AppRouter() {
  const { user, initializing, can } = useAuth();
  const [route, setRoute] = useState<string>('/dashboard');
  const [auditActorFilter, setAuditActorFilter] = useState<string>('');
  const [knowledgeInitialTab, setKnowledgeInitialTab] = useState<KnowledgeTabKey | undefined>(
    undefined
  );
  const [knowledgeSearchQuery, setKnowledgeSearchQuery] = useState<string>('');

  const navigate = useCallback(
    (
      nextRoute: string,
      options?: { knowledgeTab?: KnowledgeTabKey; searchQuery?: string }
    ) => {
      if (nextRoute !== '/audit-trail') {
        setAuditActorFilter('');
      }
      if (nextRoute === '/modules/regulatory-knowledge' && can('documents.read')) {
        setKnowledgeInitialTab(options?.knowledgeTab);
        setKnowledgeSearchQuery(options?.searchQuery ?? '');
      } else {
        setKnowledgeInitialTab(undefined);
        setKnowledgeSearchQuery('');
      }
      setRoute(nextRoute);
      window.scrollTo({ top: 0, behavior: 'instant' });
    },
    [can]
  );

  const openUserAudit = useCallback((uid: string) => {
    setAuditActorFilter(uid);
    setRoute('/audit-trail');
  }, []);

  if (initializing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F7FA] px-6 text-center">
        <ARFFLogo className="h-[72px] sm:h-[84px]" />
        <h1 className="sr-only">ARFF SAGE</h1>
        <div className="mt-4 flex justify-center">
          <ArffSageLogo variant="light" eager className="h-[58px] sm:h-[68px]" />
        </div>
        <p className="mt-2 text-xs font-medium text-[#475467]">
          From Scrolling to Learning
        </p>
        <div className="mt-6 flex items-center gap-2.5 text-xs text-[#475467]">
          <span
            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#E2E8F0] border-t-[#008B8B]"
            aria-hidden="true"
          />
          <span>Memuat konfigurasi ARFF SAGE...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const renderPage = () => {
    if (route === '/dashboard') {
      return <DashboardPage onNavigate={navigate} />;
    }
    if (route === '/users') {
      return can('users.read') ? (
        <UserManagementPage onOpenUserAudit={openUserAudit} />
      ) : (
        <AccessDenied onBack={() => navigate('/dashboard')} />
      );
    }
    if (route === '/audit-trail') {
      return can('audit.read') ? (
        <AuditTrailPage initialActorUid={auditActorFilter} />
      ) : (
        <AccessDenied onBack={() => navigate('/dashboard')} />
      );
    }
    if (route === '/documents') {
      return can('documents.read') ? (
        <DocumentManagementPage />
      ) : (
        <AccessDenied onBack={() => navigate('/dashboard')} />
      );
    }
    if (route === '/profile') {
      return <ProfilePage onNavigate={navigate} />;
    }
    if (route === '/roles') {
      return can('roles.read') ? (
        <RoleManagementPage onNavigate={navigate} />
      ) : (
        <AccessDenied onBack={() => navigate('/dashboard')} />
      );
    }
    if (route === '/settings') {
      return can('settings.read') ? (
        <SystemSettingsPage />
      ) : (
        <AccessDenied onBack={() => navigate('/dashboard')} />
      );
    }
    if (route === '/modules/exercise-management') {
      return can('exercises.read') ? (
        <ExerciseManagementPage />
      ) : (
        <AccessDenied onBack={() => navigate('/dashboard')} />
      );
    }
    if (route === '/modules/regulatory-knowledge') {
      return can('documents.read') ? (
        <KnowledgePlatformPage
          key={`${knowledgeInitialTab ?? 'dashboard'}:${knowledgeSearchQuery}`}
          initialTab={knowledgeInitialTab}
          initialSearchQuery={knowledgeSearchQuery}
        />
      ) : (
        <AccessDenied onBack={() => navigate('/dashboard')} />
      );
    }
    const operational = OPERATIONAL_MODULE_MAP[route];
    if (operational) {
      return <OperationalModulePage module={operational} onNavigate={navigate} />;
    }
    return <DashboardPage onNavigate={navigate} />;
  };

  return (
    <Suspense fallback={<ShellLoadingFallback />}>
      <AppShell currentRoute={route} onNavigate={navigate}>
        <Suspense fallback={<RoutePageFallback />}>{renderPage()}</Suspense>
      </AppShell>
    </Suspense>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
