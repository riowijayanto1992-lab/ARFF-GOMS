import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import type { AuthenticatedPrincipal, Permission } from '../../shared/types.ts';
import { hasPermission } from '../../shared/rbac.ts';
import {
  api,
  setAuthToken,
  setUnauthorizedHandler,
  type AuthStatusResponse,
} from '../api/client.ts';
import { auth, googleProvider, testConnection } from '../firebase/config.ts';
import { recordAuditLog, syncFirebasePrincipal } from '../firebase/dataService.ts';
import { useToast } from './ToastContext.tsx';

export type SessionMode = 'firebase' | 'server-cookie';

interface AuthContextValue {
  user: AuthenticatedPrincipal | null;
  sessionMode: SessionMode | null;
  backendSessionReady: boolean;
  backendSessionError: string | null;
  status: AuthStatusResponse | null;
  initializing: boolean;
  loginWithGoogle: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  bootstrap: (input: {
    idToken?: string;
    displayName?: string;
    position?: string;
    password?: string;
  }) => Promise<void>;
  syncBackendSession: () => Promise<boolean>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshStatus: () => Promise<void>;
  can: (permission: Permission) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { notify } = useToast();
  const [user, setUser] = useState<AuthenticatedPrincipal | null>(null);
  const [sessionMode, setSessionMode] = useState<SessionMode | null>(null);
  const [backendSessionReady, setBackendSessionReady] = useState(false);
  const [backendSessionError, setBackendSessionError] = useState<string | null>(null);
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [initializing, setInitializing] = useState(true);
  const sessionModeRef = useRef<SessionMode | null>(null);
  const currentUidRef = useRef<string | null>(null);

  useEffect(() => {
    sessionModeRef.current = sessionMode;
  }, [sessionMode]);

  useEffect(() => {
    currentUidRef.current = user?.uid ?? null;
  }, [user]);

  const refreshStatus = useCallback(async () => {
    const res = await api.auth.status();
    setStatus(res);
  }, []);

  const exchangeFirebaseTokenForBackendSession = useCallback(
    async (idToken: string): Promise<boolean> => {
      try {
        await api.auth.firebaseSession(idToken);
        setAuthToken(null);
        setBackendSessionReady(true);
        setBackendSessionError(null);
        return true;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Gagal membuat sesi backend terpadu (cookie HttpOnly).';
        setBackendSessionReady(false);
        setBackendSessionError(message);
        return false;
      }
    },
    []
  );

  const syncBackendSession = useCallback(async (): Promise<boolean> => {
    const fbUser = auth.currentUser;
    if (fbUser) {
      const idToken = await fbUser.getIdToken(true);
      return exchangeFirebaseTokenForBackendSession(idToken);
    }
    try {
      const me = await api.auth.me();
      setUser(me.user);
      setSessionMode('server-cookie');
      setBackendSessionReady(true);
      setBackendSessionError(null);
      return true;
    } catch (err) {
      setBackendSessionReady(false);
      setBackendSessionError(
        err instanceof Error ? err.message : 'Sesi backend tidak aktif. Silakan masuk kembali.'
      );
      return false;
    }
  }, [exchangeFirebaseTokenForBackendSession]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      // Pertahankan sesi Firestore jika hanya cookie backend yang berakhir, namun tampilkan status tidak siap secara eksplisit
      if (sessionModeRef.current === 'firebase') {
        setBackendSessionReady(false);
        setBackendSessionError(
          'Sesi backend terpadu telah berakhir. Klik "Sambungkan Ulang" untuk memperbarui sesi.'
        );
        return;
      }
      setUser(null);
      setSessionMode(null);
      setBackendSessionReady(false);
      setBackendSessionError(null);
      notify('warning', 'Sesi berakhir', 'Silakan masuk kembali untuk melanjutkan.');
    });

    let settled = false;
    const finishInit = () => {
      if (!settled) {
        settled = true;
        setInitializing(false);
      }
    };

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      await refreshStatus().catch(() => undefined);

      if (fbUser) {
        try {
          if (currentUidRef.current && currentUidRef.current !== fbUser.uid) {
            await api.auth.logout().catch(() => undefined);
          }
          await testConnection();
          const principal = await syncFirebasePrincipal(fbUser);
          const idToken = await fbUser.getIdToken();
          setUser(principal);
          setSessionMode('firebase');
          await exchangeFirebaseTokenForBackendSession(idToken);
        } catch (err) {
          setUser(null);
          setSessionMode(null);
          setBackendSessionReady(false);
          setBackendSessionError(null);
          notify(
            'error',
            'Akses Firebase ditolak',
            err instanceof Error ? err.message : 'Akun tidak memiliki izin.'
          );
          await signOut(auth).catch(() => undefined);
        } finally {
          finishInit();
        }
        return;
      }

      // Coba pulihkan sesi server menggunakan cookie HttpOnly agar bertahan saat refresh halaman
      try {
        const me = await api.auth.me();
        setUser(me.user);
        setSessionMode('server-cookie');
        setBackendSessionReady(true);
        setBackendSessionError(null);
      } catch {
        setUser(null);
        setSessionMode(null);
        setBackendSessionReady(false);
        setBackendSessionError(null);
      } finally {
        finishInit();
      }
    });

    return () => {
      unsubscribe();
      setUnauthorizedHandler(null);
    };
  }, [exchangeFirebaseTokenForBackendSession, notify, refreshStatus]);

  const loginWithGoogle = useCallback(async () => {
    const priorUid = currentUidRef.current;
    const cred = await signInWithPopup(auth, googleProvider);
    if (priorUid && priorUid !== cred.user.uid) {
      await api.auth.logout().catch(() => undefined);
    }
    const principal = await syncFirebasePrincipal(cred.user);
    const idToken = await cred.user.getIdToken();
    setAuthToken(null);
    setUser(principal);
    setSessionMode('firebase');
    const synced = await exchangeFirebaseTokenForBackendSession(idToken);
    if (!synced) {
      notify(
        'warning',
        'Sesi backend belum tersambung',
        'Anda sudah masuk ke Firebase, namun cookie sesi backend belum terbentuk. Modul Tahap 2 akan menawarkan tombol sambungkan ulang.'
      );
    }
  }, [exchangeFirebaseTokenForBackendSession, notify]);

  const login = useCallback(async (email: string, password: string) => {
    if (auth.currentUser) {
      await signOut(auth).catch(() => undefined);
    }
    const res = await api.auth.login({ email, password });
    // Sesi peramban dikelola murni melalui cookie HttpOnly dari server
    setAuthToken(null);
    setUser(res.user);
    setSessionMode('server-cookie');
    setBackendSessionReady(true);
    setBackendSessionError(null);
  }, []);

  const bootstrap = useCallback(
    async (input: {
      idToken?: string;
      displayName?: string;
      position?: string;
      password?: string;
    }) => {
      const idToken =
        input.idToken ?? (auth.currentUser ? await auth.currentUser.getIdToken(true) : undefined);
      const res = await api.auth.bootstrap({
        idToken,
        displayName: input.displayName,
        position: input.position,
        password: input.password,
      });
      // Sesi peramban dikelola murni melalui cookie HttpOnly dari server
      setAuthToken(null);
      setUser(res.user);
      setSessionMode(auth.currentUser ? 'firebase' : 'server-cookie');
      setBackendSessionReady(true);
      setBackendSessionError(null);
      await refreshStatus();
    },
    [refreshStatus]
  );

  const logout = useCallback(async () => {
    try {
      if (sessionMode === 'firebase' && user) {
        await recordAuditLog({
          actor: user,
          action: 'auth.logout',
          resourceType: 'session',
          resourceId: user.uid,
          result: 'SUCCESS',
        }).catch(() => undefined);
        await signOut(auth).catch(() => undefined);
        await api.auth.logout().catch(() => undefined);
      } else {
        await api.auth.logout().catch(() => undefined);
        if (auth.currentUser) {
          await signOut(auth).catch(() => undefined);
        }
      }
    } catch {
      // Abaikan kesalahan jaringan saat keluar
    } finally {
      setAuthToken(null);
      setUser(null);
      setSessionMode(null);
      setBackendSessionReady(false);
      setBackendSessionError(null);
    }
  }, [sessionMode, user]);

  const refreshUser = useCallback(async () => {
    if (sessionMode === 'firebase' && auth.currentUser) {
      const principal = await syncFirebasePrincipal(auth.currentUser, { recordLoginEvent: false });
      setUser(principal);
      return;
    }
    const res = await api.auth.me();
    setUser(res.user);
  }, [sessionMode]);

  const can = useCallback(
    (permission: Permission) => (user ? hasPermission(user.permissions, permission) : false),
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        sessionMode,
        backendSessionReady,
        backendSessionError,
        status,
        initializing,
        loginWithGoogle,
        login,
        bootstrap,
        syncBackendSession,
        logout,
        refreshUser,
        refreshStatus,
        can,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
