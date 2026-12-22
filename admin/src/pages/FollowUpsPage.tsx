import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  fetchAdminFollowUps,
  updateFollowUp,
  type FollowUpMeta,
  type FollowUpQueueItem
} from '../api/enquiries';
import { ApiClientError } from '../api/client';
import { useAdminAuth } from '../auth/AdminAuthContext';
import { ErrorState } from '../components/ErrorState';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  IconClock,
  Modal,
  PageHeader,
  Pagination,
  TableSkeleton,
  Tabs
} from '../components/ui';

type BucketFilter = 'overdue' | 'upcoming' | 'completed' | 'all';
const VALID_BUCKETS: readonly BucketFilter[] = ['overdue', 'upcoming', 'completed', 'all'];

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatEnum(v: string): string {
  return v
    .toLowerCase()
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

export function FollowUpsPage() {
  const { accessToken, hasPermission } = useAdminAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const canEdit = hasPermission('follow_ups:edit');

  const initialBucketParam = searchParams.get('bucket') as BucketFilter | null;
  const [bucket, setBucket] = useState<BucketFilter>(
    initialBucketParam && VALID_BUCKETS.includes(initialBucketParam) ? initialBucketParam : 'overdue'
  );
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<FollowUpQueueItem[]>([]);
  const [meta, setMeta] = useState<FollowUpMeta>({
    page: 1,
    limit: 20,
    total: 0,
    summary: { overdueCount: 0, upcomingCount: 0, completedCount: 0 }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Reschedule modal state
  const [rescheduleTarget, setRescheduleTarget] = useState<FollowUpQueueItem | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleNotes, setRescheduleNotes] = useState('');
  const [rescheduling, setRescheduling] = useState(false);

  const loadQueue = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetchAdminFollowUps(accessToken, { page, limit: 20, bucket }, signal);
        setItems(res.data);
        setMeta(res.meta);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load follow-ups');
      } finally {
        setLoading(false);
      }
    },
    [accessToken, page, bucket]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadQueue(controller.signal);
    return () => controller.abort();
  }, [loadQueue]);

  const handleBucketChange = (next: BucketFilter) => {
    setBucket(next);
    setPage(1);
    setSearchParams({ bucket: next }, { replace: true });
  };

  const handleToggleComplete = async (id: string, isCompleted: boolean) => {
    if (!accessToken) return;
    setFeedback(null);
    try {
      await updateFollowUp(accessToken, id, { isCompleted });
      setFeedback({
        type: 'success',
        text: isCompleted ? 'Follow-up marked completed.' : 'Follow-up reopened.'
      });
      await loadQueue();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Failed to update follow-up.'
      });
    }
  };

  const openReschedule = (item: FollowUpQueueItem) => {
    setRescheduleTarget(item);
    setRescheduleDate(toLocalDateTimeInput(item.nextFollowUpAt));
    setRescheduleNotes(item.notes);
    setFeedback(null);
  };

  const handleRescheduleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !rescheduleTarget) return;
    setRescheduling(true);
    setFeedback(null);
    try {
      await updateFollowUp(accessToken, rescheduleTarget.id, {
        nextFollowUpAt: rescheduleDate ? new Date(rescheduleDate).toISOString() : null,
        notes: rescheduleNotes.trim() || rescheduleTarget.notes,
        isCompleted: false
      });
      setRescheduleTarget(null);
      setFeedback({ type: 'success', text: 'Follow-up rescheduled.' });
      await loadQueue();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Failed to reschedule follow-up.'
      });
    } finally {
      setRescheduling(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(meta.total / meta.limit));

  return (
    <div className="page-stack">
      <PageHeader
        title="Follow-ups"
        description="Manage overdue, upcoming, and completed outreach callbacks across service enquiries."
        actions={
          <Link to="/enquiries" className="ui-btn ui-btn--secondary ui-btn--md">
            All enquiries
          </Link>
        }
      />

      <div>
        <Tabs<BucketFilter>
          ariaLabel="Filter follow-ups by queue status"
          value={bucket}
          onChange={handleBucketChange}
          options={[
            {
              value: 'overdue',
              label: 'Overdue',
              count: meta.summary.overdueCount,
              tone: meta.summary.overdueCount > 0 ? 'danger' : 'default'
            },
            { value: 'upcoming', label: 'Upcoming', count: meta.summary.upcomingCount },
            { value: 'completed', label: 'Completed', count: meta.summary.completedCount },
            { value: 'all', label: 'All', count: meta.total }
          ]}
        />
      </div>

      {feedback && (
        <Alert tone={feedback.type} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      )}

      <Card>
        {loading && <TableSkeleton rows={5} cols={6} />}
        {!loading && error && <ErrorState message={error} onRetry={() => void loadQueue()} />}

        {!loading && !error && items.length === 0 && (
          <EmptyState
            icon={<IconClock size={22} />}
            title={`No ${bucket === 'all' ? '' : `${bucket} `}follow-ups`}
            description="When administrators schedule outreach callbacks on enquiries, they appear here."
          />
        )}

        {!loading && !error && items.length > 0 && (
          <>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Enquiry</th>
                    <th>Contact</th>
                    <th>Channel &amp; Outcome</th>
                    <th>Notes</th>
                    <th>Scheduled</th>
                    <th>Status</th>
                    <th className="col-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((fu) => (
                    <tr key={fu.id}>
                      <td>
                        <Link to={`/enquiries/${fu.enquiry.id}`} className="ui-text-link">
                          <code>{fu.enquiry.referenceCode}</code>
                        </Link>
                        <div className="ui-cell-sub">{fu.enquiry.service.name}</div>
                      </td>
                      <td>
                        <div className="ui-cell-primary">{fu.enquiry.contactName ?? '—'}</div>
                        <div className="ui-cell-sub tabular-nums">
                          {fu.enquiry.contactPhoneE164 ?? '—'}
                        </div>
                      </td>
                      <td>
                        <Badge tone="gold">{formatEnum(fu.channel)}</Badge>
                        <div className="ui-cell-sub">{formatEnum(fu.outcome)}</div>
                      </td>
                      <td style={{ maxWidth: 280 }}>{fu.notes}</td>
                      <td className="ui-cell-sub tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                        {fu.nextFollowUpAt ? new Date(fu.nextFollowUpAt).toLocaleString() : '—'}
                      </td>
                      <td>
                        {fu.isCompleted ? (
                          <Badge tone="success" dot>
                            Completed
                          </Badge>
                        ) : fu.isOverdue ? (
                          <Badge tone="warning" dot>
                            Overdue
                          </Badge>
                        ) : (
                          <Badge tone="info" dot>
                            Upcoming
                          </Badge>
                        )}
                      </td>
                      <td className="col-right">
                        <div className="ui-cell-actions">
                          <Link
                            to={`/enquiries/${fu.enquiry.id}`}
                            className="ui-btn ui-btn--tertiary ui-btn--sm"
                          >
                            Open
                          </Link>
                          {canEdit && !fu.isCompleted && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => openReschedule(fu)}
                            >
                              Reschedule
                            </Button>
                          )}
                          {canEdit && (
                            <Button
                              variant={fu.isCompleted ? 'secondary' : 'primary'}
                              size="sm"
                              onClick={() => void handleToggleComplete(fu.id, !fu.isCompleted)}
                            >
                              {fu.isCompleted ? 'Reopen' : 'Done'}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {meta.total > meta.limit && (
              <Pagination
                page={meta.page}
                totalPages={totalPages}
                totalItems={meta.total}
                itemLabel="follow-ups"
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </Card>

      <Modal
        open={Boolean(rescheduleTarget)}
        title="Reschedule follow-up"
        subtitle={
          rescheduleTarget
            ? `${rescheduleTarget.enquiry.referenceCode} · ${rescheduleTarget.enquiry.contactName ?? 'Contact'}`
            : undefined
        }
        size="sm"
        busy={rescheduling}
        onClose={() => setRescheduleTarget(null)}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={rescheduling}
              onClick={() => setRescheduleTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="reschedule-fu-form"
              variant="primary"
              loading={rescheduling}
            >
              {rescheduling ? 'Saving...' : 'Save schedule'}
            </Button>
          </>
        }
      >
        <form
          id="reschedule-fu-form"
          className="ui-form-stack"
          onSubmit={(e) => void handleRescheduleSubmit(e)}
        >
          <Field label="Next follow-up date & time" htmlFor="reschedule-at" required>
            <input
              id="reschedule-at"
              type="datetime-local"
              className="ui-input"
              value={rescheduleDate}
              onChange={(e) => setRescheduleDate(e.target.value)}
              required
              disabled={rescheduling}
            />
          </Field>
          <Field label="Notes" htmlFor="reschedule-notes" required>
            <textarea
              id="reschedule-notes"
              className="ui-textarea"
              rows={3}
              value={rescheduleNotes}
              onChange={(e) => setRescheduleNotes(e.target.value)}
              required
              disabled={rescheduling}
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
