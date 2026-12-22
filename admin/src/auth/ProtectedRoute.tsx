import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAdminAuth } from './AdminAuthContext';
import { LoadingState } from '../components/LoadingState';
import { AccessDeniedPage } from '../pages/AccessDeniedPage';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredPermission?: string;
}

export function ProtectedRoute({ children, requiredPermission }: ProtectedRouteProps) {
  const { isRestoring, isAuthenticated, hasPermission } = useAdminAuth();
  const location = useLocation();

  if (isRestoring) {
    return (
      <main className="login-shell">
        <div className="card login-card">
          <LoadingState label="Restoring secure admin session..." />
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return <AccessDeniedPage requiredPermission={requiredPermission} />;
  }

  return <>{children}</>;
}
