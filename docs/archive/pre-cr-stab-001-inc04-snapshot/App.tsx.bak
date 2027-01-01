import { useState } from 'react';
import type { OperationalModule } from '../shared/types.ts';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { ToastProvider } from './context/ToastContext.tsx';
import { AppShell } from './components/AppShell.tsx';
import { ARFFLogo } from './components/ARFFLogo.tsx';
import { EmptyState } from './components/EmptyState.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { UserManagementPage } from './pages/UserManagementPage.tsx';
import { AuditTrailPage } from './pages/AuditTrailPage.tsx';
import { DocumentManagementPage } from './pages/DocumentManagementPage.tsx';
import { SystemSettingsPage } from './pages/SystemSettingsPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { RoleManagementPage } from './pages/RoleManagementPage.tsx';
import { OperationalModulePage } from './pages/OperationalModulePage.tsx';
import { ExerciseManagementPage } from './pages/ExerciseManagementPage.tsx';
import { KnowledgePlatformPage, type KnowledgeTabKey } from './pages/KnowledgePlatformPage.tsx';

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

  if (initializing) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F5F7FA] px-6 text-center">
        <ARFFLogo className="h-[88px] sm:h-[96px]" />
        <h1 className="mt-4 font-display text-2xl font-extrabold tracking-[0.06em] text-[#0B1F3A]">
          ARFF <span className="text-[#008B8B]">CORE</span>
        </h1>
        <p className="mt-1 text-[11px] font-semibold tracking-[0.14em] text-[#164E78]">
          COMMAND • OPERATIONS • RESPONSE • EMERGENCY
        </p>
        <p className="mt-1 text-xs text-[#667085]">
          Integrated Governance &amp; Operational Management Platform
        </p>
        <div className="mt-6 flex items-center gap-2.5 text-xs text-[#475467]">
          <span
            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#E2E8F0] border-t-[#008B8B]"
            aria-hidden="true"
          />
          <span>Memuat konfigurasi ARFF CORE...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const navigate = (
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
  };

  const openUserAudit = (uid: string) => {
    setAuditActorFilter(uid);
    setRoute('/audit-trail');
  };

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
    <AppShell currentRoute={route} onNavigate={navigate}>
      {renderPage()}
    </AppShell>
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
