import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { API_BASE_URL, fetchBackendHealth, type HealthResponseData } from '../api/health';
import { ADMIN_MODULES } from '../config/navigation';
import { useAdminAuth } from '../auth/AdminAuthContext';
import { LoadingState } from '../components/LoadingState';
import { ErrorState } from '../components/ErrorState';

export function DashboardPlaceholderPage() {
  const { admin, hasPermission } = useAdminAuth();
  const [health, setHealth] = useState<HealthResponseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHealth = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchBackendHealth(signal);
      setHealth(data);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setHealth(null);
      setError(
        err instanceof Error
          ? err.message
          : 'Could not reach the Divine Bharat backend API.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadHealth(controller.signal);
    return () => controller.abort();
  }, [loadHealth]);

  return (
    <div className="page-stack">
      <section className="card hero-banner-card">
        <div className="hero-banner-copy">
          <span className="badge badge-gold">Step 2 · Live Admin Auth &amp; Dynamic RBAC</span>
          <h2>Welcome, {admin?.fullName ?? 'Administrator'}</h2>
          <p>
            You are signed in via a real server-side PostgreSQL session and dynamic database-backed
            permissions. Dashboard operational KPIs and module management UIs remain under
            development for subsequent Release 1 steps.
          </p>
        </div>
        <div className="hero-banner-actions">
          <button type="button" className="btn-primary" onClick={() => void loadHealth()}>
            Recheck API Health
          </button>
        </div>
      </section>

      {admin && (
        <section className="card">
          <div className="card-header-row">
            <div>
              <h3>Active Admin Session</h3>
              <p className="card-subtitle">
                Permissions enforced server-side on every protected API endpoint.
              </p>
            </div>
            <span className="badge badge-success">Authenticated</span>
          </div>
          <dl className="status-grid">
            <div className="status-item">
              <dt>Email</dt>
              <dd>{admin.email}</dd>
            </div>
            <div className="status-item">
              <dt>Assigned Roles</dt>
              <dd>{admin.roles.map((r) => r.name).join(', ') || 'None'}</dd>
            </div>
            <div className="status-item">
              <dt>Granted Permissions</dt>
              <dd>{admin.permissions.length} permission codes</dd>
            </div>
          </dl>
        </section>
      )}

      <section className="card">
        <div className="card-header-row">
          <div>
            <h3>Backend API &amp; PostgreSQL Connectivity</h3>
            <p className="card-subtitle">
              Live check against <code>{API_BASE_URL}/health</code>
            </p>
          </div>
          {health && (
            <span
              className={`badge ${health.status === 'ok' ? 'badge-success' : 'badge-warn'}`}
            >
              {health.status === 'ok' ? 'API Healthy' : 'API Degraded'}
            </span>
          )}
        </div>

        {loading && <LoadingState label="Checking backend API health..." />}

        {!loading && error && (
          <ErrorState
            title="Backend API unreachable"
            message={`${error} Ensure the backend server is running via "npm run dev:backend".`}
            onRetry={() => void loadHealth()}
          />
        )}

        {!loading && !error && health && (
          <dl className="status-grid">
            <div className="status-item">
              <dt>Service</dt>
              <dd>{health.service}</dd>
            </div>
            <div className="status-item">
              <dt>Environment</dt>
              <dd>{health.environment}</dd>
            </div>
            <div className="status-item">
              <dt>Database Status</dt>
              <dd>
                <span
                  className={`badge ${
                    health.database.status === 'connected' ? 'badge-success' : 'badge-warn'
                  }`}
                >
                  {health.database.status}
                </span>
              </dd>
            </div>
            <div className="status-item">
              <dt>Uptime</dt>
              <dd>{health.uptimeSeconds}s</dd>
            </div>
          </dl>
        )}
      </section>

      <section className="card">
        <div className="card-header-row">
          <div>
            <h3>Admin Modules Overview (11)</h3>
            <p className="card-subtitle">
              Navigation visibility reflects your active permissions. Unfinished modules remain
              marked under development—no mock data is displayed.
            </p>
          </div>
        </div>

        <div className="modules-grid">
          {ADMIN_MODULES.map((mod) => {
            const permitted = hasPermission(mod.requiredPermission);
            return (
              <Link key={mod.id} to={mod.path} className="module-tile">
                <div className="module-tile-top">
                  <span className="module-group-tag">{mod.group}</span>
                  <span className={`badge ${permitted ? 'badge-gold' : 'badge-warn'}`}>
                    {permitted ? 'Permitted' : 'No Access'}
                  </span>
                </div>
                <h4>{mod.label}</h4>
                <p>{mod.shortDescription}</p>
                <p style={{ marginTop: '0.45rem', fontSize: '0.75rem', fontWeight: 600 }}>
                  {mod.step2ApiStatus}
                </p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
