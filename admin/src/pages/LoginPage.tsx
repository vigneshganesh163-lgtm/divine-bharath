import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../auth/AdminAuthContext';
import { ApiClientError } from '../api/client';
import { LoadingState } from '../components/LoadingState';
import { Alert, Button, Field, IconLock } from '../components/ui';

export function LoginPage() {
  const { isAuthenticated, isRestoring, login } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from ?? '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (isRestoring) {
    return (
      <main className="login-shell">
        <section className="login-card">
          <LoadingState label="Restoring administrator session..." />
        </section>
      </main>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={fromPath} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    const nextErrors: { email?: string; password?: string } = {};

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      nextErrors.email = 'Enter a valid administrator email address.';
    }
    if (!password) {
      nextErrors.password = 'Enter your password.';
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await login(trimmedEmail, password);
      navigate(fromPath, { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to sign in right now. Verify the backend API is running.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-shell">
      <section className="login-card">
        <div className="login-brand">
          <div className="brand-mark brand-mark--lg" aria-hidden="true">
            DB
          </div>
          <p className="login-eyebrow">Divine Bharat</p>
          <h1 className="login-title">Sign in to Admin Console</h1>
          <p className="login-subtitle">
            Enter your verified administrator credentials to manage operations and content.
          </p>
        </div>

        {errorMessage && (
          <Alert tone="error" title="Sign in failed" className="login-alert">
            {errorMessage}
          </Alert>
        )}

        <form
          className="ui-form-stack"
          style={{ marginTop: errorMessage ? '1rem' : 0 }}
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
        >
          <Field label="Email address" htmlFor="admin-email" required error={fieldErrors.email}>
            <input
              id="admin-email"
              type="email"
              className="ui-input"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }}
              placeholder="admin@divinebharat.in"
              autoComplete="username"
              required
              disabled={submitting}
            />
          </Field>

          <Field label="Password" htmlFor="admin-password" required error={fieldErrors.password}>
            <input
              id="admin-password"
              type="password"
              className="ui-input"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password)
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              disabled={submitting}
            />
          </Field>

          <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        <div className="login-security-note">
          <IconLock size={14} />
          <span>Protected by server-side RBAC and HTTP-only refresh sessions.</span>
        </div>
      </section>
    </main>
  );
}
