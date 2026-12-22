import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  fetchAdminSettings,
  updateAdminSettings,
  type PlatformSettingsData
} from '../api/adminModules';
import { useAdminAuth } from '../auth/AdminAuthContext';
import { LoadingState } from '../components/LoadingState';
import { ErrorState } from '../components/ErrorState';
import { Alert, Badge, Button, Card, CardHeader, Field, PageHeader } from '../components/ui';

export function SettingsPage() {
  const { accessToken, hasPermission } = useAdminAuth();
  const canEditBranding = hasPermission('settings:edit') || hasPermission('settings:manage');
  const canManageOperational = hasPermission('settings:manage');

  const [data, setData] = useState<PlatformSettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [platformName, setPlatformName] = useState('');
  const [brandTagline, setBrandTagline] = useState('');
  const [supportPhone, setSupportPhone] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [supportLocation, setSupportLocation] = useState('');
  const [privacyNoticeVersion, setPrivacyNoticeVersion] = useState('');
  const [defaultTimezone, setDefaultTimezone] = useState('Asia/Kolkata');
  const [defaultLanguage, setDefaultLanguage] = useState<'EN' | 'TA' | 'HI'>('EN');
  const [guestEnquiriesEnabled, setGuestEnquiriesEnabled] = useState(true);
  const [enquiryReferencePrefix, setEnquiryReferencePrefix] = useState('DB');

  const hydrate = (s: PlatformSettingsData) => {
    setPlatformName(s.platformName);
    setBrandTagline(s.brandTagline);
    setSupportPhone(s.supportPhone);
    setSupportEmail(s.supportEmail);
    setSupportLocation(s.supportLocation);
    setPrivacyNoticeVersion(s.privacyNoticeVersion);
    setDefaultTimezone(s.defaultTimezone);
    setDefaultLanguage(s.defaultLanguage);
    setGuestEnquiriesEnabled(s.guestEnquiriesEnabled);
    setEnquiryReferencePrefix(s.enquiryReferencePrefix);
  };

  const loadSettings = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetchAdminSettings(accessToken, signal);
        setData(res);
        hydrate(res);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load settings');
      } finally {
        setLoading(false);
      }
    },
    [accessToken]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadSettings(controller.signal);
    return () => controller.abort();
  }, [loadSettings]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !canEditBranding) return;
    setSaving(true);
    setFeedback(null);

    try {
      const payload: Parameters<typeof updateAdminSettings>[1] = {
        platformName: platformName.trim(),
        brandTagline: brandTagline.trim(),
        supportPhone: supportPhone.trim(),
        supportEmail: supportEmail.trim(),
        supportLocation: supportLocation.trim(),
        privacyNoticeVersion: privacyNoticeVersion.trim()
      };

      if (canManageOperational) {
        payload.defaultTimezone = defaultTimezone;
        payload.defaultLanguage = defaultLanguage;
        payload.guestEnquiriesEnabled = guestEnquiriesEnabled;
        payload.enquiryReferencePrefix = enquiryReferencePrefix.trim().toUpperCase();
      }

      const updated = await updateAdminSettings(accessToken, payload);
      setData(updated);
      hydrate(updated);
      setFeedback({ type: 'success', text: 'Platform settings saved and logged.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save platform settings'
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="page-stack">
        <PageHeader title="Settings" />
        <LoadingState label="Loading platform settings..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="page-stack">
        <PageHeader title="Settings" />
        <ErrorState
          title="Could not load settings"
          message={error ?? 'No settings returned'}
          onRetry={() => void loadSettings()}
        />
      </div>
    );
  }

  return (
    <div className="page-stack">
      <PageHeader
        title="Settings"
        description="Configure platform branding, public support contact details, and operational defaults. Server secrets remain strictly in environment variables."
        actions={
          canEditBranding ? (
            <Button type="submit" form="platform-settings-form" variant="primary" loading={saving}>
              {saving ? 'Saving...' : 'Save settings'}
            </Button>
          ) : undefined
        }
      />

      {feedback && (
        <Alert tone={feedback.type} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      )}

      <form id="platform-settings-form" onSubmit={(e) => void handleSave(e)} className="page-stack">
        <Card>
          <CardHeader
            title="Platform Branding & Support Contact"
            description="Public-facing identity details and privacy notice version."
            actions={!canEditBranding ? <Badge tone="neutral">Read-Only</Badge> : undefined}
          />
          <div className="ui-form-stack">
            <div className="ui-form-grid-2">
              <Field label="Platform name" htmlFor="set-name" required>
                <input
                  id="set-name"
                  type="text"
                  className="ui-input"
                  required
                  disabled={!canEditBranding}
                  value={platformName}
                  onChange={(e) => setPlatformName(e.target.value)}
                />
              </Field>
              <Field label="Brand tagline" htmlFor="set-tagline" required>
                <input
                  id="set-tagline"
                  type="text"
                  className="ui-input"
                  required
                  disabled={!canEditBranding}
                  value={brandTagline}
                  onChange={(e) => setBrandTagline(e.target.value)}
                />
              </Field>
            </div>
            <div className="ui-form-grid-3">
              <Field label="Support phone" htmlFor="set-phone" required>
                <input
                  id="set-phone"
                  type="text"
                  className="ui-input"
                  required
                  disabled={!canEditBranding}
                  value={supportPhone}
                  onChange={(e) => setSupportPhone(e.target.value)}
                />
              </Field>
              <Field label="Support email" htmlFor="set-email" required>
                <input
                  id="set-email"
                  type="email"
                  className="ui-input"
                  required
                  disabled={!canEditBranding}
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                />
              </Field>
              <Field label="Privacy notice version" htmlFor="set-privacy" required>
                <input
                  id="set-privacy"
                  type="text"
                  className="ui-input"
                  required
                  disabled={!canEditBranding}
                  value={privacyNoticeVersion}
                  onChange={(e) => setPrivacyNoticeVersion(e.target.value)}
                />
              </Field>
            </div>
            <Field label="Support location" htmlFor="set-location" required>
              <input
                id="set-location"
                type="text"
                className="ui-input"
                required
                disabled={!canEditBranding}
                value={supportLocation}
                onChange={(e) => setSupportLocation(e.target.value)}
              />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Operational Defaults"
            description="Timezone, default language, reference code prefix, and guest enquiry policy."
            actions={
              !canManageOperational ? (
                <Badge tone="neutral">Requires settings:manage</Badge>
              ) : undefined
            }
          />
          <div className="ui-form-stack">
            <div className="ui-form-grid-3">
              <Field label="Default timezone" htmlFor="set-tz">
                <select
                  id="set-tz"
                  className="ui-select"
                  disabled={!canManageOperational}
                  value={defaultTimezone}
                  onChange={(e) => setDefaultTimezone(e.target.value)}
                >
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                  <option value="UTC">UTC</option>
                  <option value="Asia/Singapore">Asia/Singapore</option>
                  <option value="Europe/London">Europe/London</option>
                  <option value="America/New_York">America/New_York</option>
                </select>
              </Field>
              <Field label="Default language" htmlFor="set-lang">
                <select
                  id="set-lang"
                  className="ui-select"
                  disabled={!canManageOperational}
                  value={defaultLanguage}
                  onChange={(e) => setDefaultLanguage(e.target.value as 'EN' | 'TA' | 'HI')}
                >
                  <option value="EN">English (EN)</option>
                  <option value="TA">Tamil (TA)</option>
                  <option value="HI">Hindi (HI)</option>
                </select>
              </Field>
              <Field
                label="Enquiry reference prefix"
                htmlFor="set-prefix"
                helperText="2–6 uppercase letters"
              >
                <input
                  id="set-prefix"
                  type="text"
                  className="ui-input"
                  maxLength={6}
                  disabled={!canManageOperational}
                  value={enquiryReferencePrefix}
                  onChange={(e) => setEnquiryReferencePrefix(e.target.value.toUpperCase())}
                />
              </Field>
            </div>

            <label
              className={`checkbox-card ${guestEnquiriesEnabled ? 'is-selected' : ''}`}
              style={{ maxWidth: 440 }}
            >
              <input
                type="checkbox"
                disabled={!canManageOperational}
                checked={guestEnquiriesEnabled}
                onChange={(e) => setGuestEnquiriesEnabled(e.target.checked)}
              />
              <span className="checkbox-card-text">
                <strong>Allow unverified guest enquiries</strong>
                <small>Guest contacts stay strictly isolated from verified customer accounts</small>
              </span>
            </label>

            <div className="ui-pagination" style={{ marginTop: 0 }}>
              <span className="ui-pagination-meta tabular-nums">
                Last updated {new Date(data.updatedAt).toLocaleString()}
                {data.updatedBy ? ` by ${data.updatedBy.fullName}` : ''}
              </span>
              {canEditBranding && (
                <Button type="submit" variant="primary" loading={saving}>
                  {saving ? 'Saving...' : 'Save settings'}
                </Button>
              )}
            </div>
          </div>
        </Card>
      </form>

      <Card>
        <CardHeader
          title="Runtime & Integration Status"
          description="Read-only environment status reported by the backend API. No secrets are transmitted."
          actions={<Badge tone="neutral">Read-Only</Badge>}
        />
        <dl className="ui-kv-grid">
          <div className="ui-kv-item">
            <dt>Environment</dt>
            <dd>
              <code>{data.safeRuntimeInfo.environment}</code>
            </dd>
          </div>
          <div className="ui-kv-item">
            <dt>API Version</dt>
            <dd>
              <code>{data.safeRuntimeInfo.apiVersion}</code>
            </dd>
          </div>
          <div className="ui-kv-item">
            <dt>Allowed CORS Origins</dt>
            <dd className="tabular-nums">{data.safeRuntimeInfo.corsAllowedOriginsCount} configured</dd>
          </div>
          <div className="ui-kv-item">
            <dt>Admin Session TTL</dt>
            <dd className="tabular-nums">{data.safeRuntimeInfo.adminSessionTtlDays} day(s)</dd>
          </div>
          <div className="ui-kv-item">
            <dt>Email Provider</dt>
            <dd>
              <Badge
                tone={data.safeRuntimeInfo.integrations.emailProviderConfigured ? 'success' : 'neutral'}
                dot
              >
                {data.safeRuntimeInfo.integrations.emailProviderConfigured
                  ? 'Configured'
                  : 'Not integrated'}
              </Badge>
            </dd>
          </div>
          <div className="ui-kv-item">
            <dt>SMS / OTP Provider</dt>
            <dd>
              <Badge
                tone={data.safeRuntimeInfo.integrations.smsOtpProviderConfigured ? 'success' : 'neutral'}
                dot
              >
                {data.safeRuntimeInfo.integrations.smsOtpProviderConfigured
                  ? 'Configured'
                  : 'Pending integration'}
              </Badge>
            </dd>
          </div>
          <div className="ui-kv-item">
            <dt>Daily Panchangam Engine</dt>
            <dd>
              <Badge
                tone={
                  data.safeRuntimeInfo.integrations.panchangamEngineConfigured
                    ? 'success'
                    : 'neutral'
                }
                dot
              >
                {data.safeRuntimeInfo.integrations.panchangamEngineConfigured
                  ? 'Configured'
                  : 'Pending selection'}
              </Badge>
            </dd>
          </div>
          <div className="ui-kv-item">
            <dt>Payment Gateway</dt>
            <dd>
              <Badge
                tone={data.safeRuntimeInfo.integrations.paymentGatewayConfigured ? 'success' : 'neutral'}
                dot
              >
                {data.safeRuntimeInfo.integrations.paymentGatewayConfigured
                  ? 'Enabled'
                  : 'Not enabled in R1'}
              </Badge>
            </dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}
