import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react';
import {
  loginAdminApi,
  logoutAdminApi,
  refreshAdminSessionApi,
  type AdminUserProfile
} from '../api/client';

interface AdminAuthContextValue {
  admin: AdminUserProfile | null;
  accessToken: string | null;
  isRestoring: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (permissionCode: string) => boolean;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  // Access JWT lives strictly in JS memory (never localStorage or sessionStorage)
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [admin, setAdmin] = useState<AdminUserProfile | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    async function restoreSession() {
      try {
        const result = await refreshAdminSessionApi(controller.signal);
        setAccessToken(result.accessToken);
        setAdmin(result.admin);
      } catch {
        setAccessToken(null);
        setAdmin(null);
      } finally {
        setIsRestoring(false);
      }
    }

    void restoreSession();
    return () => controller.abort();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await loginAdminApi(email, password);
    setAccessToken(result.accessToken);
    setAdmin(result.admin);
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutAdminApi();
    } finally {
      setAccessToken(null);
      setAdmin(null);
    }
  }, []);

  const hasPermission = useCallback(
    (permissionCode: string) => {
      if (!admin) return false;
      return admin.permissions.includes(permissionCode);
    },
    [admin]
  );

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      admin,
      accessToken,
      isRestoring,
      isAuthenticated: Boolean(admin && accessToken),
      login,
      logout,
      hasPermission
    }),
    [admin, accessToken, isRestoring, login, logout, hasPermission]
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return ctx;
}
