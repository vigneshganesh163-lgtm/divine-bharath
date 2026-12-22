import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ADMIN_MODULES } from './config/navigation';
import { AdminAuthProvider } from './auth/AdminAuthContext';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { AdminLayout } from './components/AdminLayout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { ServiceManagementPage } from './pages/ServiceManagementPage';
import { EnquiriesPage } from './pages/EnquiriesPage';
import { EnquiryDetailPage } from './pages/EnquiryDetailPage';
import { FollowUpsPage } from './pages/FollowUpsPage';
import { CustomersPage } from './pages/CustomersPage';
import { WebsiteManagementPage } from './pages/WebsiteManagementPage';
import { UserManagementPage } from './pages/UserManagementPage';
import { RolesPermissionsPage } from './pages/RolesPermissionsPage';
import { ActivityLogsPage } from './pages/ActivityLogsPage';
import { SettingsPage } from './pages/SettingsPage';
import { DailyPanjangamPage } from './pages/DailyPanjangamPage';
import { ModulePlaceholderPage } from './pages/ModulePlaceholderPage';

const IMPLEMENTED_PATHS = new Set([
  '/',
  '/website-management',
  '/service-management',
  '/daily-panjangam',
  '/enquiries',
  '/follow-ups',
  '/customers',
  '/user-management',
  '/roles-permissions',
  '/activity-logs',
  '/settings'
]);

export function App() {
  const placeholderModules = ADMIN_MODULES.filter((mod) => !IMPLEMENTED_PATHS.has(mod.path));

  return (
    <ErrorBoundary>
      <AdminAuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            <Route
              element={
                <ProtectedRoute>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route
                path="/"
                element={
                  <ProtectedRoute requiredPermission="dashboard:view">
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/website-management"
                element={
                  <ProtectedRoute requiredPermission="website_management:view">
                    <WebsiteManagementPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/service-management"
                element={
                  <ProtectedRoute requiredPermission="service_management:view">
                    <ServiceManagementPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/daily-panjangam"
                element={
                  <ProtectedRoute requiredPermission="daily_panjangam:view">
                    <DailyPanjangamPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/enquiries"
                element={
                  <ProtectedRoute requiredPermission="enquiries:view">
                    <EnquiriesPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/enquiries/:id"
                element={
                  <ProtectedRoute requiredPermission="enquiries:view">
                    <EnquiryDetailPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/follow-ups"
                element={
                  <ProtectedRoute requiredPermission="follow_ups:view">
                    <FollowUpsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/customers"
                element={
                  <ProtectedRoute requiredPermission="customers:view">
                    <CustomersPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/user-management"
                element={
                  <ProtectedRoute requiredPermission="user_management:view">
                    <UserManagementPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/roles-permissions"
                element={
                  <ProtectedRoute requiredPermission="roles_permissions:view">
                    <RolesPermissionsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/activity-logs"
                element={
                  <ProtectedRoute requiredPermission="activity_logs:view">
                    <ActivityLogsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/settings"
                element={
                  <ProtectedRoute requiredPermission="settings:view">
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />

              {placeholderModules.map((mod) => (
                <Route
                  key={mod.id}
                  path={mod.path}
                  element={
                    <ProtectedRoute requiredPermission={mod.requiredPermission}>
                      <ModulePlaceholderPage module={mod} />
                    </ProtectedRoute>
                  }
                />
              ))}
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AdminAuthProvider>
    </ErrorBoundary>
  );
}
