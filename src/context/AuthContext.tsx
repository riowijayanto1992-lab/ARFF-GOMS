import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import type { AuthenticatedPrincipal, Permission } from '../../shared/types.ts';
import { hasPermission } from '../../shared/rbac.ts';
import { AUTH_ERROR_MESSAGES, mapAuthErrorToUserMessage } from '../../shared/authErrors.ts';
import {
  api,
  ApiClientError,
  setAuthToken,
  setUnauthorizedHandler,
  type AuthStatusResponse,
} from '../api/client.ts';
import { auth, googleProvider } from '../firebase/authClient.ts';
import { useToast } from './ToastContext.tsx';

export { mapAuthErrorToUserMessage };
export type SessionMode = 'firebase' | 'server-cookie';

interface AuthContextValue {
  user: AuthenticatedPrincipal | null;
  sessionMode: SessionMode | null;
  backendSessionReady: boolean;
  backendSessionError: string | null;
  status: AuthStatusResponse | null;
  initializing: boolean;
  loginWithGoogle: () => Promise<void>;
  bootstrap: (input: {
    idToken?: string;
    displayName?: string;
    position?: string;
  }) => Promise<void>;
  syncBackendSession: () => Promise<boolean>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshStatus: () => Promise<void>;
  can: (permission: Permission) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const MSG_NO_ACCESS = AUTH_ERROR_MESSAGES.NO_ACCESS;
const MSG_SESSION_EXPIRED = AUTH_ERROR_MESSAGES.SESSION_EXPIRED;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { notify } = useToast();
  const [user, setUser] = useState<AuthenticatedPrincipal | null>(null);
  const [sessionMode, setSessionMode] = useState<SessionMode | null>(null);
  const [backendSessionReady, setBackendSessionReady] = useState(false);
  const [backendSessionError, setBackendSessionError] = useState<string | null>(null);
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [initializing, setInitializing] = useState(true);
  const currentUidRef = useRef<string | null>(null);
  const loginInProgressRef = useRef(false);

  useEffect(() => {
    currentUidRef.current = user?.uid ?? null;
  }, [user]);

  const clearAuthState = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setSessionMode(null);
    setBackendSessionReady(false);
    setBackendSessionError(null);
  }, []);

  const refreshStatus = useCallback(async () => {
    const res = await api.auth.status();
    setStatus(res);
  }, []);

  /**
   * Fail-closed backend session exchange.
   * Never opens dashboard or keeps local Firebase auth active when backend rejects the session.
   */
  const establishBackendSession = useCallback(
    async (idToken: string): Promise<AuthenticatedPrincipal> => {
      const sessionRes = await api.auth.firebaseSession(idToken);
      setAuthToken(null);
      setUser(sessionRes.user);
      setSessionMode(sessionRes.persistenceMode === 'firebase' ? 'firebase' : 'server-cookie');
      setBackendSessionReady(true);
      setBackendSessionError(null);
      return sessionRes.user;
    },
    []
  );

  const syncBackendSession = useCallback(async (): Promise<boolean> => {
    const fbUser = auth.currentUser;
    if (fbUser) {
      try {
        const idToken = await fbUser.getIdToken(true);
        await establishBackendSession(idToken);
        return true;
      } catch (err) {
        await signOut(auth).catch(() => undefined);
        clearAuthState();
        setBackendSessionError(mapAuthErrorToUserMessage(err));
        return false;
      }
    }
    try {
      const me = await api.auth.me();
      setUser(me.user);
      setSessionMode('server-cookie');
      setBackendSessionReady(true);
      setBackendSessionError(null);
      return true;
    } catch {
      clearAuthState();
      return false;
    }
  }, [clearAuthState, establishBackendSession]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void signOut(auth).catch(() => undefined);
      clearAuthState();
      notify('warning', 'Sesi berakhir', MSG_SESSION_EXPIRED);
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

      // Avoid double exchange while interactive loginWithGoogle() is actively running
      if (loginInProgressRef.current) {
        finishInit();
        return;
      }

      if (fbUser) {
        try {
          if (!fbUser.email || !fbUser.emailVerified) {
            throw new ApiClientError(403, 'EMAIL_NOT_VERIFIED', MSG_NO_ACCESS, '');
          }
          if (currentUidRef.current && currentUidRef.current !== fbUser.uid) {
            await api.auth.logout().catch(() => undefined);
          }
          const idToken = await fbUser.getIdToken();
          await establishBackendSession(idToken);
        } catch (err) {
          // Fail-closed: clear local Firebase session immediately if backend session fails
          await signOut(auth).catch(() => undefined);
          await api.auth.logout().catch(() => undefined);
          clearAuthState();
          setBackendSessionError(mapAuthErrorToUserMessage(err));
        } finally {
          finishInit();
        }
        return;
      }

      try {
        const me = await api.auth.me();
        setUser(me.user);
        setSessionMode('server-cookie');
        setBackendSessionReady(true);
        setBackendSessionError(null);
      } catch {
        clearAuthState();
      } finally {
        finishInit();
      }
    });

    return () => {
      unsubscribe();
      setUnauthorizedHandler(null);
    };
  }, [clearAuthState, establishBackendSession, notify, refreshStatus]);

  const loginWithGoogle = useCallback(async () => {
    if (loginInProgressRef.current) return;
    loginInProgressRef.current = true;
    const priorUid = currentUidRef.current;
    setBackendSessionError(null);

    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.email || !cred.user.emailVerified) {
        await signOut(auth).catch(() => undefined);
        clearAuthState();
        throw new Error(MSG_NO_ACCESS);
      }

      if (priorUid && priorUid !== cred.user.uid) {
        await api.auth.logout().catch(() => undefined);
      }

      const idToken = await cred.user.getIdToken();
      try {
        await establishBackendSession(idToken);
      } catch (sessionErr) {
        // Controlled one-time initial administrator provisioning:
        // Only attempted when server explicitly reports bootstrapRequired AND INITIAL_ADMIN_UID configured.
        // Server still strictly enforces decoded.uid === INITIAL_ADMIN_UID and atomic system_bootstrap/CGK lock.
        if (sessionErr instanceof ApiClientError && sessionErr.code === 'NOT_ALLOWLISTED') {
          const latestStatus = await api.auth.status().catch(() => null);
          if (latestStatus) {
            setStatus(latestStatus);
          }
          if (latestStatus?.bootstrapRequired && latestStatus.initialAdminProvisioningConfigured) {
            const safeDisplayName = cred.user.displayName?.trim();
            const bootRes = await api.auth.bootstrap({
              idToken,
              displayName:
                safeDisplayName && safeDisplayName.length >= 2
                  ? safeDisplayName.slice(0, 100)
                  : undefined,
            });
            setAuthToken(null);
            setUser(bootRes.user);
            setSessionMode(
              latestStatus.persistenceMode === 'firebase' ? 'firebase' : 'server-cookie'
            );
            setBackendSessionReady(true);
            setBackendSessionError(null);
            await refreshStatus().catch(() => undefined);
            return;
          }
        }
        throw sessionErr;
      }
    } catch (err) {
      // Fail-closed: cancel login and clear local auth state if any step fails
      await signOut(auth).catch(() => undefined);
      await api.auth.logout().catch(() => undefined);
      clearAuthState();
      if (err instanceof Error && err.message === MSG_NO_ACCESS) {
        throw err;
      }
      throw new Error(mapAuthErrorToUserMessage(err));
    } finally {
      loginInProgressRef.current = false;
    }
  }, [clearAuthState, establishBackendSession, refreshStatus]);

  const bootstrap = useCallback(
    async (input: { idToken?: string; displayName?: string; position?: string }) => {
      const idToken =
        input.idToken ?? (auth.currentUser ? await auth.currentUser.getIdToken(true) : undefined);
      const res = await api.auth.bootstrap({
        idToken,
        displayName: input.displayName,
        position: input.position,
      });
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
      await api.auth.logout().catch(() => undefined);
      if (auth.currentUser) {
        await signOut(auth).catch(() => undefined);
      }
    } catch {
      // Ignore network errors during logout cleanup
    } finally {
      clearAuthState();
    }
  }, [clearAuthState]);

  const refreshUser = useCallback(async () => {
    const res = await api.auth.me();
    setUser(res.user);
  }, []);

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
