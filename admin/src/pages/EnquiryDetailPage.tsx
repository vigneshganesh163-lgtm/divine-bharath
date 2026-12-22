import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  addEnquiryNote,
  assignEnquiry,
  createEnquiryFollowUp,
  fetchAdminEnquiryById,
  fetchEnquiryAssignees,
  updateEnquiryStatus,
  updateFollowUp,
  type EnquiryAssigneeOption,
  type EnquiryDetail,
  type EnquiryPriority,
  type EnquiryStatus,
  type FollowUpChannel,
  type FollowUpOutcome
} from '../api/enquiries';
import { ApiClientError } from '../api/client';
import { useAdminAuth } from '../auth/AdminAuthContext';
import { LoadingState } from '../components/LoadingState';
import { ErrorState } from '../components/ErrorState';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  IconArrowLeft,
  PageHeader,
  type BadgeTone
} from '../components/ui';

const STATUS_OPTIONS: readonly EnquiryStatus[] = [
  'NEW',
  'ASSIGNED',
  'CONTACTED',
  'IN_PROGRESS',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED'
];

function getStatusTone(status: EnquiryStatus): BadgeTone {
  switch (status) {
    case 'NEW':
      return 'info';
    case 'ASSIGNED':
    case 'CONTACTED':
      return 'gold';
    case 'IN_PROGRESS':
      return 'brand';
    case 'CONFIRMED':
    case 'COMPLETED':
      return 'success';
    case 'CANCELLED':
      return 'danger';
  }
}

function formatEnum(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

export function EnquiryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { accessToken, hasPermission } = useAdminAuth();

  const canEditEnquiry = hasPermission('enquiries:edit');
  const canAssignEnquiry = hasPermission('enquiries:manage');
  const canCreateFollowUp = hasPermission('follow_ups:create');
  const canEditFollowUp = hasPermission('follow_ups:edit');

  const [enquiry, setEnquiry] = useState<EnquiryDetail | null>(null);
  const [assignees, setAssignees] = useState<EnquiryAssigneeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Status form
  const [nextStatus, setNextStatus] = useState<EnquiryStatus>('NEW');
  const [nextPriority, setNextPriority] = useState<EnquiryPriority>('NORMAL');
  const [statusReason, setStatusReason] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  // Assignment
  const [selectedAssigneeId, setSelectedAssigneeId] = useState('');
  const [savingAssign, setSavingAssign] = useState(false);

  // Note form
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // Follow-up form
  const [fuChannel, setFuChannel] = useState<FollowUpChannel>('CALL');
  const [fuOutcome, setFuOutcome] = useState<FollowUpOutcome>('CONNECTED');
  const [fuNotes, setFuNotes] = useState('');
  const [fuNextAt, setFuNextAt] = useState('');
  const [savingFu, setSavingFu] = useState(false);

  const loadDetail = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken || !id) return;
      setLoading(true);
      setError(null);
      try {
        const data = await fetchAdminEnquiryById(accessToken, id, signal);
        setEnquiry(data);
        setNextStatus(data.status);
        setNextPriority(data.priority);
        setSelectedAssigneeId(data.assignedTo?.id ?? '');
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load enquiry details');
      } finally {
        setLoading(false);
      }
    },
    [accessToken, id]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDetail(controller.signal);
    return () => controller.abort();
  }, [loadDetail]);

  useEffect(() => {
    if (!accessToken || !canAssignEnquiry) return;
    const controller = new AbortController();
    fetchEnquiryAssignees(accessToken, controller.signal)
      .then(setAssignees)
      .catch(() => {});
    return () => controller.abort();
  }, [accessToken, canAssignEnquiry]);

  const handleStatusUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !id) return;
    setSavingStatus(true);
    setFeedback(null);
    try {
      await updateEnquiryStatus(accessToken, id, {
        status: nextStatus,
        priority: nextPriority,
        reason: statusReason.trim() || undefined
      });
      setStatusReason('');
      setFeedback({ type: 'success', text: `Enquiry status updated to ${formatEnum(nextStatus)}.` });
      await loadDetail();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Failed to update status.'
      });
    } finally {
      setSavingStatus(false);
    }
  };

  const handleAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !id) return;
    setSavingAssign(true);
    setFeedback(null);
    try {
      await assignEnquiry(accessToken, id, selectedAssigneeId || null);
      setFeedback({ type: 'success', text: 'Enquiry assignment updated.' });
      await loadDetail();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Failed to update assignment.'
      });
    } finally {
      setSavingAssign(false);
    }
  };

  const handleAddNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !id || !noteText.trim()) return;
    setSavingNote(true);
    setFeedback(null);
    try {
      await addEnquiryNote(accessToken, id, noteText.trim());
      setNoteText('');
      setFeedback({ type: 'success', text: 'Internal note added.' });
      await loadDetail();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Failed to add internal note.'
      });
    } finally {
      setSavingNote(false);
    }
  };

  const handleCreateFollowUp = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !id || !fuNotes.trim()) return;
    setSavingFu(true);
    setFeedback(null);
    try {
      await createEnquiryFollowUp(accessToken, id, {
        channel: fuChannel,
        outcome: fuOutcome,
        notes: fuNotes.trim(),
        nextFollowUpAt: fuNextAt ? new Date(fuNextAt).toISOString() : null
      });
      setFuNotes('');
      setFuNextAt('');
      setFeedback({ type: 'success', text: 'Follow-up recorded.' });
      await loadDetail();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Failed to record follow-up.'
      });
    } finally {
      setSavingFu(false);
    }
  };

  const handleToggleFollowUpComplete = async (followUpId: string, nextCompleted: boolean) => {
    if (!accessToken) return;
    setFeedback(null);
    try {
      await updateFollowUp(accessToken, followUpId, { isCompleted: nextCompleted });
      setFeedback({
        type: 'success',
        text: nextCompleted ? 'Follow-up marked completed.' : 'Follow-up reopened.'
      });
      await loadDetail();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Failed to update follow-up.'
      });
    }
  };

  if (loading) {
    return (
      <div className="page-stack">
        <LoadingState label="Loading enquiry details..." />
      </div>
    );
  }

  if (error || !enquiry) {
    return (
      <div className="page-stack">
        <ErrorState message={error ?? 'Enquiry not found'} onRetry={() => void loadDetail()} />
        <div>
          <Link to="/enquiries" className="ui-btn ui-btn--secondary ui-btn--md">
            <IconArrowLeft size={15} />
            <span>Back to Enquiries</span>
          </Link>
        </div>
      </div>
    );
  }

  const contactName = enquiry.isGuestEnquiry
    ? enquiry.guestContact?.fullName
    : enquiry.customer?.fullName;
  const contactPhone = enquiry.isGuestEnquiry
    ? enquiry.guestContact?.phoneE164
    : enquiry.customer?.primaryPhoneE164;
  const contactEmail = enquiry.isGuestEnquiry
    ? enquiry.guestContact?.email
    : enquiry.customer?.email;
  const contactCity = enquiry.isGuestEnquiry ? enquiry.guestContact?.city : enquiry.customer?.city;

  return (
    <div className="page-stack">
      <PageHeader
        breadcrumbs={[
          { label: 'Enquiries', to: '/enquiries' },
          { label: enquiry.referenceCode }
        ]}
        title={enquiry.referenceCode}
        meta={
          <>
            <Badge tone="brand">{enquiry.service.name}</Badge>
            <Badge tone={getStatusTone(enquiry.status)} dot>
              {formatEnum(enquiry.status)}
            </Badge>
            <Badge tone="neutral">Priority: {formatEnum(enquiry.priority)}</Badge>
          </>
        }
        description={`Created ${new Date(enquiry.createdAt).toLocaleString()} · Source: ${enquiry.source} · Language: ${enquiry.preferredLanguage}`}
        actions={
          <Link to="/enquiries" className="ui-btn ui-btn--secondary ui-btn--md">
            <IconArrowLeft size={15} />
            <span>All enquiries</span>
          </Link>
        }
      />

      {feedback && (
        <Alert tone={feedback.type} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      )}

      <div className="detail-two-col">
        <div className="page-stack">
          <Card>
            <CardHeader
              title="Contact Information"
              actions={
                <Badge tone={enquiry.isGuestEnquiry ? 'neutral' : 'success'} dot>
                  {enquiry.isGuestEnquiry ? 'Unverified Guest Contact' : 'Verified Customer'}
                </Badge>
              }
            />
            <dl className="ui-kv-grid">
              <div className="ui-kv-item">
                <dt>Name</dt>
                <dd>{contactName ?? '—'}</dd>
              </div>
              <div className="ui-kv-item">
                <dt>Phone (E.164)</dt>
                <dd className="tabular-nums">{contactPhone ?? '—'}</dd>
              </div>
              <div className="ui-kv-item">
                <dt>Email</dt>
                <dd>{contactEmail ?? '—'}</dd>
              </div>
              <div className="ui-kv-item">
                <dt>City</dt>
                <dd>{contactCity ?? '—'}</dd>
              </div>
            </dl>
            {enquiry.message && (
              <div className="ui-subpanel" style={{ marginTop: '1rem' }}>
                <h3 className="ui-subpanel-title">Enquiry Message</h3>
                <p style={{ margin: 0, fontSize: '0.875rem' }}>{enquiry.message}</p>
              </div>
            )}
          </Card>

          {(enquiry.astrologyDetails || enquiry.astrologyDetailsRestricted) && (
            <Card>
              <CardHeader
                title="Astrology Birth Details"
                actions={<Badge tone="gold">Confidential PII</Badge>}
              />
              {enquiry.astrologyDetailsRestricted ? (
                <Alert tone="info">
                  Birth details are protected. Viewing requires the{' '}
                  <code>enquiries:view_astrology</code> permission.
                </Alert>
              ) : (
                enquiry.astrologyDetails && (
                  <dl className="ui-kv-grid">
                    <div className="ui-kv-item">
                      <dt>Consultation Type</dt>
                      <dd>{enquiry.astrologyDetails.consultationType ?? 'General'}</dd>
                    </div>
                    <div className="ui-kv-item">
                      <dt>Birth Date</dt>
                      <dd className="tabular-nums">{enquiry.astrologyDetails.birthDate}</dd>
                    </div>
                    <div className="ui-kv-item">
                      <dt>Birth Time</dt>
                      <dd className="tabular-nums">
                        {enquiry.astrologyDetails.birthTime ?? 'Not supplied'}
                      </dd>
                    </div>
                    <div className="ui-kv-item">
                      <dt>Birthplace</dt>
                      <dd>{enquiry.astrologyDetails.birthPlace}</dd>
                    </div>
                    {enquiry.astrologyDetails.requestDescription && (
                      <div className="ui-kv-item" style={{ gridColumn: '1 / -1' }}>
                        <dt>Request Description</dt>
                        <dd>{enquiry.astrologyDetails.requestDescription}</dd>
                      </div>
                    )}
                  </dl>
                )
              )}
            </Card>
          )}

          {enquiry.yogaWellnessDetails && (
            <Card>
              <CardHeader
                title="Yoga & Wellness Details"
                actions={<Badge tone="brand">Release 1 Service</Badge>}
              />
              <dl className="ui-kv-grid">
                <div className="ui-kv-item">
                  <dt>Requested Programme</dt>
                  <dd>{enquiry.yogaWellnessDetails.requestedProgram}</dd>
                </div>
                <div className="ui-kv-item">
                  <dt>Preferred Schedule</dt>
                  <dd>{enquiry.yogaWellnessDetails.preferredSchedule}</dd>
                </div>
                {enquiry.yogaWellnessDetails.enquiryDescription && (
                  <div className="ui-kv-item" style={{ gridColumn: '1 / -1' }}>
                    <dt>Description</dt>
                    <dd>{enquiry.yogaWellnessDetails.enquiryDescription}</dd>
                  </div>
                )}
              </dl>
            </Card>
          )}

          <Card>
            <CardHeader title={`Follow-ups (${enquiry.followUps.length})`} />
            {canCreateFollowUp && (
              <form
                className="ui-subpanel ui-form-stack"
                style={{ marginBottom: '1rem' }}
                onSubmit={(e) => void handleCreateFollowUp(e)}
              >
                <h3 className="ui-subpanel-title">Log follow-up</h3>
                <div className="ui-form-grid-3">
                  <Field label="Channel" htmlFor="fu-channel">
                    <select
                      id="fu-channel"
                      className="ui-select"
                      value={fuChannel}
                      onChange={(e) => setFuChannel(e.target.value as FollowUpChannel)}
                      disabled={savingFu}
                    >
                      <option value="CALL">Call</option>
                      <option value="WHATSAPP">WhatsApp</option>
                      <option value="EMAIL">Email</option>
                      <option value="INTERNAL_NOTE">Internal Note</option>
                    </select>
                  </Field>
                  <Field label="Outcome" htmlFor="fu-outcome">
                    <select
                      id="fu-outcome"
                      className="ui-select"
                      value={fuOutcome}
                      onChange={(e) => setFuOutcome(e.target.value as FollowUpOutcome)}
                      disabled={savingFu}
                    >
                      <option value="CONNECTED">Connected</option>
                      <option value="NO_ANSWER">No Answer</option>
                      <option value="CALLBACK_REQUESTED">Callback Requested</option>
                      <option value="INFO_SENT">Info Sent</option>
                      <option value="CONFIRMED">Confirmed</option>
                      <option value="DECLINED">Declined</option>
                    </select>
                  </Field>
                  <Field label="Next follow-up" htmlFor="fu-next">
                    <input
                      id="fu-next"
                      type="datetime-local"
                      className="ui-input"
                      value={fuNextAt}
                      onChange={(e) => setFuNextAt(e.target.value)}
                      disabled={savingFu}
                    />
                  </Field>
                </div>
                <Field label="Notes" htmlFor="fu-notes" required>
                  <textarea
                    id="fu-notes"
                    className="ui-textarea"
                    rows={2}
                    value={fuNotes}
                    onChange={(e) => setFuNotes(e.target.value)}
                    placeholder="Summary of outreach..."
                    required
                    disabled={savingFu}
                  />
                </Field>
                <div>
                  <Button type="submit" variant="primary" size="sm" loading={savingFu}>
                    {savingFu ? 'Saving...' : 'Add follow-up'}
                  </Button>
                </div>
              </form>
            )}

            {enquiry.followUps.length === 0 ? (
              <p className="ui-card-desc">No follow-ups recorded yet.</p>
            ) : (
              <ul className="ui-timeline">
                {enquiry.followUps.map((fu) => {
                  const overdue =
                    !fu.isCompleted &&
                    fu.nextFollowUpAt !== null &&
                    new Date(fu.nextFollowUpAt) < new Date();
                  return (
                    <li key={fu.id} className="ui-timeline-item">
                      <div className="ui-timeline-top">
                        <div className="chip-row">
                          <Badge tone="gold">{formatEnum(fu.channel)}</Badge>
                          <Badge tone="neutral">{formatEnum(fu.outcome)}</Badge>
                          <Badge
                            tone={fu.isCompleted ? 'success' : overdue ? 'warning' : 'info'}
                            dot
                          >
                            {fu.isCompleted ? 'Completed' : overdue ? 'Overdue' : 'Scheduled'}
                          </Badge>
                        </div>
                        {canEditFollowUp && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => void handleToggleFollowUpComplete(fu.id, !fu.isCompleted)}
                          >
                            {fu.isCompleted ? 'Reopen' : 'Mark done'}
                          </Button>
                        )}
                      </div>
                      <p className="ui-timeline-body">{fu.notes}</p>
                      <div className="ui-timeline-meta tabular-nums">
                        {fu.author.fullName} · {new Date(fu.createdAt).toLocaleString()}
                        {fu.nextFollowUpAt
                          ? ` · Next: ${new Date(fu.nextFollowUpAt).toLocaleString()}`
                          : ''}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title={`Internal Notes (${enquiry.internalNotes.length})`} />
            {canEditEnquiry && (
              <form
                className="ui-form-stack"
                style={{ marginBottom: '1rem' }}
                onSubmit={(e) => void handleAddNote(e)}
              >
                <Field label="Add note" htmlFor="enq-internal-note">
                  <textarea
                    id="enq-internal-note"
                    className="ui-textarea"
                    rows={2}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Add an internal operational note..."
                    required
                    disabled={savingNote}
                  />
                </Field>
                <div>
                  <Button type="submit" variant="secondary" size="sm" loading={savingNote}>
                    {savingNote ? 'Saving...' : 'Save note'}
                  </Button>
                </div>
              </form>
            )}

            {enquiry.internalNotes.length === 0 ? (
              <p className="ui-card-desc">No internal notes added yet.</p>
            ) : (
              <ul className="ui-timeline">
                {enquiry.internalNotes.map((n) => (
                  <li key={n.id} className="ui-timeline-item">
                    <p className="ui-timeline-body">{n.note}</p>
                    <div className="ui-timeline-meta tabular-nums">
                      {n.author.fullName} · {new Date(n.createdAt).toLocaleString()}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {/* Right Operations Column */}
        <div className="page-stack">
          <Card>
            <CardHeader title="Status & Priority" />
            {canEditEnquiry ? (
              <form className="ui-form-stack" onSubmit={(e) => void handleStatusUpdate(e)}>
                <Field label="Status" htmlFor="det-status">
                  <select
                    id="det-status"
                    className="ui-select"
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as EnquiryStatus)}
                    disabled={savingStatus}
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {formatEnum(st)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Priority" htmlFor="det-priority">
                  <select
                    id="det-priority"
                    className="ui-select"
                    value={nextPriority}
                    onChange={(e) => setNextPriority(e.target.value as EnquiryPriority)}
                    disabled={savingStatus}
                  >
                    <option value="LOW">Low</option>
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </Field>
                <Field label="Reason" htmlFor="det-reason" helperText="Optional audit note">
                  <input
                    id="det-reason"
                    type="text"
                    className="ui-input"
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    placeholder="Reason for status change..."
                    disabled={savingStatus}
                  />
                </Field>
                <Button type="submit" variant="primary" fullWidth loading={savingStatus}>
                  {savingStatus ? 'Updating...' : 'Update status'}
                </Button>
              </form>
            ) : (
              <p className="ui-card-desc">
                Requires <code>enquiries:edit</code> permission.
              </p>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Assignment"
              description={`Assigned to: ${enquiry.assignedTo ? enquiry.assignedTo.fullName : 'Unassigned'}`}
            />
            {canAssignEnquiry ? (
              <form className="ui-form-stack" onSubmit={(e) => void handleAssignSubmit(e)}>
                <Field label="Administrator" htmlFor="det-assignee">
                  <select
                    id="det-assignee"
                    className="ui-select"
                    value={selectedAssigneeId}
                    onChange={(e) => setSelectedAssigneeId(e.target.value)}
                    disabled={savingAssign}
                  >
                    <option value="">Unassigned</option>
                    {assignees.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} ({u.email})
                      </option>
                    ))}
                  </select>
                </Field>
                <Button type="submit" variant="secondary" fullWidth loading={savingAssign}>
                  {savingAssign ? 'Saving...' : 'Save assignment'}
                </Button>
              </form>
            ) : (
              <p className="ui-card-desc">
                Requires <code>enquiries:manage</code> permission.
              </p>
            )}
          </Card>

          <Card>
            <CardHeader title={`Status History (${enquiry.statusHistory.length})`} />
            <ul className="ui-timeline">
              {enquiry.statusHistory.map((h) => (
                <li key={h.id} className="ui-timeline-item">
                  <div className="ui-timeline-body">
                    <strong>{h.fromStatus ? formatEnum(h.fromStatus) : 'Created'}</strong> →{' '}
                    <strong>{formatEnum(h.toStatus)}</strong>
                  </div>
                  {h.reason && <div className="ui-cell-sub">{h.reason}</div>}
                  <div className="ui-timeline-meta tabular-nums">
                    {h.changedBy?.fullName ?? 'System'} · {new Date(h.createdAt).toLocaleString()}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
