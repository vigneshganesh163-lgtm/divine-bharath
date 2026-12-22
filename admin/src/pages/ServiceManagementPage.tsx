import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  fetchAdminServices,
  reorderAdminServices,
  updateAdminService,
  type AdminServiceItem,
  type ServiceStatus
} from '../api/services';
import { ApiClientError } from '../api/client';
import { useAdminAuth } from '../auth/AdminAuthContext';
import { ErrorState } from '../components/ErrorState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  IconArrowDown,
  IconArrowUp,
  IconLayers,
  IconRefresh,
  Modal,
  PageHeader,
  TableSkeleton
} from '../components/ui';

const STATUS_LABELS: Record<ServiceStatus, string> = {
  ACTIVE: 'Active (R1)',
  ENQUIRY_ONLY: 'Enquiry Only',
  COMING_SOON: 'Coming Soon',
  HIDDEN: 'Hidden'
};

export function ServiceManagementPage() {
  const { accessToken, hasPermission } = useAdminAuth();
  const canEditCopy =
    hasPermission('service_management:edit') || hasPermission('service_management:manage');
  const canManageAvailability = hasPermission('service_management:manage');

  const [services, setServices] = useState<AdminServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [editing, setEditing] = useState<AdminServiceItem | null>(null);
  const [shortDescription, setShortDescription] = useState('');
  const [introContent, setIntroContent] = useState('');
  const [status, setStatus] = useState<ServiceStatus>('ENQUIRY_ONLY');
  const [enquiryEnabled, setEnquiryEnabled] = useState(true);
  const [displayOrder, setDisplayOrder] = useState(1);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [pendingConfirmHide, setPendingConfirmHide] = useState(false);

  const loadServices = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) return;
      setLoading(true);
      setError(null);
      try {
        const data = await fetchAdminServices(accessToken, signal);
        setServices(data);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load official services');
      } finally {
        setLoading(false);
      }
    },
    [accessToken]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadServices(controller.signal);
    return () => controller.abort();
  }, [loadServices]);

  const openEditor = (svc: AdminServiceItem) => {
    setEditing(svc);
    setShortDescription(svc.shortDescription);
    setIntroContent(svc.introContent ?? '');
    setStatus(svc.status);
    setEnquiryEnabled(svc.enquiryEnabled);
    setDisplayOrder(svc.displayOrder);
    setFormError(null);
    setFeedback(null);
  };

  const handleStatusChange = (nextStatus: ServiceStatus) => {
    setStatus(nextStatus);
    if (nextStatus === 'ENQUIRY_ONLY') {
      setEnquiryEnabled(true);
    } else if (nextStatus === 'HIDDEN') {
      setEnquiryEnabled(false);
    }
  };

  const performSave = async () => {
    if (!accessToken || !editing) return;
    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      const payload: {
        shortDescription?: string;
        introContent?: string | null;
        status?: ServiceStatus;
        enquiryEnabled?: boolean;
        displayOrder?: number;
      } = {};

      if (canEditCopy) {
        payload.shortDescription = shortDescription.trim();
        payload.introContent = introContent.trim() || null;
      }
      if (canManageAvailability) {
        payload.status = status;
        payload.enquiryEnabled = enquiryEnabled;
        payload.displayOrder = displayOrder;
      }

      const updated = await updateAdminService(accessToken, editing.id, payload);
      setServices((prev) =>
        prev
          .map((item) => (item.id === updated.id ? updated : item))
          .sort((a, b) => a.displayOrder - b.displayOrder)
      );
      setEditing(null);
      setPendingConfirmHide(false);
      setFeedback({ type: 'success', text: `Updated "${updated.name}" successfully.` });
    } catch (err) {
      setPendingConfirmHide(false);
      setFormError(
        err instanceof ApiClientError ? err.message : 'Failed to save service changes.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) return;

    if (shortDescription.trim().length < 10) {
      setFormError('Short description must be at least 10 characters.');
      return;
    }

    if (canManageAvailability && status === 'HIDDEN' && editing.status !== 'HIDDEN') {
      setPendingConfirmHide(true);
      return;
    }

    void performSave();
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    if (!accessToken || !canManageAvailability) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= services.length) return;

    const nextList = [...services];
    const current = nextList[index];
    const swap = nextList[targetIndex];
    if (!current || !swap) return;

    nextList[index] = swap;
    nextList[targetIndex] = current;

    const reorderPayload = nextList.map((svc, idx) => ({
      id: svc.id,
      displayOrder: idx + 1
    }));

    setReordering(true);
    setFeedback(null);
    try {
      const updated = await reorderAdminServices(accessToken, reorderPayload);
      setServices(updated);
      setFeedback({ type: 'success', text: 'Updated service display order.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Failed to reorder services.'
      });
    } finally {
      setReordering(false);
    }
  };

  return (
    <div className="page-stack">
      <PageHeader
        title="Service Management"
        description="Manage descriptions, visibility, enquiry availability, and ordering for all 11 independent Divine Bharat services."
        actions={
          <Button variant="secondary" size="sm" loading={loading} onClick={() => void loadServices()}>
            <IconRefresh size={14} />
            <span>Refresh</span>
          </Button>
        }
      />

      {feedback && (
        <Alert tone={feedback.type} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      )}

      <Card>
        <CardHeader
          title={`Official Services (${services.length})`}
          description="Services remain independent records and cannot be merged or deleted to preserve Release 1 scope and enquiry history."
        />

        {loading && <TableSkeleton rows={6} cols={6} />}
        {!loading && error && <ErrorState message={error} onRetry={() => void loadServices()} />}

        {!loading && !error && services.length === 0 && (
          <EmptyState
            icon={<IconLayers size={22} />}
            title="No services initialized"
            description="Run the database seed to populate the 11 official Divine Bharat services."
          />
        )}

        {!loading && !error && services.length > 0 && (
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Service</th>
                  <th>Status</th>
                  <th>Visibility</th>
                  <th>Enquiries</th>
                  <th className="col-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {services.map((svc, idx) => (
                  <tr key={svc.id}>
                    <td>
                      <div className="order-cell">
                        <strong className="tabular-nums">{svc.displayOrder}</strong>
                        {canManageAvailability && (
                          <div className="order-btns">
                            <Button
                              variant="secondary"
                              size="sm"
                              iconOnly
                              aria-label={`Move ${svc.name} up`}
                              title="Move up"
                              disabled={idx === 0 || reordering}
                              onClick={() => void handleMove(idx, -1)}
                            >
                              <IconArrowUp size={13} />
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              iconOnly
                              aria-label={`Move ${svc.name} down`}
                              title="Move down"
                              disabled={idx === services.length - 1 || reordering}
                              onClick={() => void handleMove(idx, 1)}
                            >
                              <IconArrowDown size={13} />
                            </Button>
                          </div>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="ui-cell-primary">
                        {svc.name}{' '}
                        {svc.isRelease1Functional && <Badge tone="gold">Functional R1</Badge>}
                      </div>
                      <div className="ui-cell-sub">{svc.shortDescription}</div>
                    </td>
                    <td>
                      <Badge
                        tone={
                          svc.status === 'ACTIVE'
                            ? 'success'
                            : svc.status === 'HIDDEN'
                              ? 'warning'
                              : 'neutral'
                        }
                        dot
                      >
                        {STATUS_LABELS[svc.status]}
                      </Badge>
                    </td>
                    <td>
                      <Badge tone={svc.isPubliclyVisible ? 'success' : 'warning'}>
                        {svc.isPubliclyVisible ? 'Public' : 'Hidden'}
                      </Badge>
                    </td>
                    <td>
                      <div className="chip-row">
                        <Badge tone={svc.enquiryEnabled ? 'brand' : 'neutral'}>
                          {svc.enquiryEnabled ? 'Open' : 'Closed'}
                        </Badge>
                        <span className="ui-cell-sub tabular-nums">({svc.enquiriesCount})</span>
                      </div>
                    </td>
                    <td className="col-right">
                      <div className="ui-cell-actions">
                        {canEditCopy || canManageAvailability ? (
                          <Button variant="secondary" size="sm" onClick={() => openEditor(svc)}>
                            Edit
                          </Button>
                        ) : (
                          <span className="ui-cell-sub">Read-only</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(editing)}
        title={editing ? `Edit ${editing.name}` : 'Edit service'}
        subtitle={editing ? `Slug: ${editing.slug}` : undefined}
        size="md"
        busy={saving}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" disabled={saving} onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="edit-service-form" variant="primary" loading={saving}>
              {saving ? 'Saving...' : 'Save changes'}
            </Button>
          </>
        }
      >
        {formError && (
          <Alert tone="error" onDismiss={() => setFormError(null)}>
            {formError}
          </Alert>
        )}
        {editing && (
          <form
            id="edit-service-form"
            className="ui-form-stack"
            style={{ marginTop: formError ? '1rem' : 0 }}
            onSubmit={handleFormSubmit}
          >
            <Field label="Short description" htmlFor="svc-short-desc" required>
              <textarea
                id="svc-short-desc"
                className="ui-textarea"
                rows={3}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                disabled={!canEditCopy || saving}
                required
              />
            </Field>

            <Field label="Introductory content" htmlFor="svc-intro">
              <textarea
                id="svc-intro"
                className="ui-textarea"
                rows={4}
                value={introContent}
                onChange={(e) => setIntroContent(e.target.value)}
                disabled={!canEditCopy || saving}
              />
            </Field>

            {canManageAvailability && (
              <>
                <div className="ui-form-grid-2">
                  <Field label="Status & visibility" htmlFor="svc-status">
                    <select
                      id="svc-status"
                      className="ui-select"
                      value={status}
                      onChange={(e) => handleStatusChange(e.target.value as ServiceStatus)}
                      disabled={saving}
                    >
                      {editing.isRelease1Functional && (
                        <option value="ACTIVE">Active (Visible · Functional R1)</option>
                      )}
                      <option value="ENQUIRY_ONLY">Enquiry Only (Visible · Open)</option>
                      <option value="COMING_SOON">Coming Soon (Visible · Preview)</option>
                      <option value="HIDDEN">Hidden (Not Publicly Visible)</option>
                    </select>
                  </Field>

                  <Field label="Display order" htmlFor="svc-order">
                    <input
                      id="svc-order"
                      type="number"
                      className="ui-input"
                      min={1}
                      max={100}
                      value={displayOrder}
                      onChange={(e) => setDisplayOrder(Number(e.target.value))}
                      disabled={saving}
                    />
                  </Field>
                </div>

                <label className="ui-checkbox-label">
                  <input
                    type="checkbox"
                    checked={enquiryEnabled}
                    onChange={(e) => setEnquiryEnabled(e.target.checked)}
                    disabled={saving || status === 'ENQUIRY_ONLY' || status === 'HIDDEN'}
                  />
                  <span>
                    Enable enquiries{' '}
                    {status === 'ENQUIRY_ONLY'
                      ? '(required for Enquiry Only)'
                      : status === 'HIDDEN'
                        ? '(disabled when Hidden)'
                        : ''}
                  </span>
                </label>
              </>
            )}
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={pendingConfirmHide}
        title="Hide service from public website?"
        message={`Setting "${editing?.name ?? ''}" to Hidden removes it from public discovery and disables new public enquiries. Existing enquiry records are preserved.`}
        confirmLabel="Hide service"
        variant="destructive"
        busy={saving}
        onConfirm={() => void performSave()}
        onCancel={() => setPendingConfirmHide(false)}
      />
    </div>
  );
}
