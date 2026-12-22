import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  createAdminEnquiry,
  fetchAdminEnquiries,
  type CreateEnquiryPayload,
  type EnquiryListItem,
  type EnquiryPriority,
  type EnquiryStatus,
  type PaginationMeta
} from '../api/enquiries';
import { fetchAdminServices, type AdminServiceItem } from '../api/services';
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
  IconInbox,
  IconPlus,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  TableSkeleton,
  type BadgeTone
} from '../components/ui';

const ENQUIRY_STATUSES: readonly EnquiryStatus[] = [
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

function getPriorityTone(priority: EnquiryPriority): BadgeTone {
  switch (priority) {
    case 'URGENT':
      return 'danger';
    case 'HIGH':
      return 'warning';
    case 'NORMAL':
      return 'neutral';
    case 'LOW':
      return 'neutral';
  }
}

function formatEnumLabel(val: string): string {
  return val
    .toLowerCase()
    .split('_')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

export function EnquiriesPage() {
  const { accessToken, hasPermission } = useAdminAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const canCreate = hasPermission('enquiries:create');
  const canListServices = hasPermission('service_management:view');
  const canViewFollowUps = hasPermission('follow_ups:view');

  const initialStatus = searchParams.get('status') ?? '';
  const initialService = searchParams.get('service') ?? '';

  const [items, setItems] = useState<EnquiryListItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ page: 1, limit: 15, total: 0 });
  const [services, setServices] = useState<AdminServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Filters
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [serviceSlug, setServiceSlug] = useState(initialService);
  const [statusFilter, setStatusFilter] = useState(
    ENQUIRY_STATUSES.includes(initialStatus as EnquiryStatus) ? initialStatus : ''
  );
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Create Enquiry Modal
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [newServiceSlug, setNewServiceSlug] = useState('astrology');
  const [guestFullName, setGuestFullName] = useState('');
  const [guestPhoneE164, setGuestPhoneE164] = useState('+91');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestCity, setGuestCity] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<'EN' | 'TA' | 'HI'>('EN');
  const [priority, setPriority] = useState<EnquiryPriority>('NORMAL');
  const [message, setMessage] = useState('');

  // Astrology fields
  const [consultationType, setConsultationType] = useState('JANMA_JATHAGAM');
  const [birthDate, setBirthDate] = useState('');
  const [birthTime, setBirthTime] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [astroDescription, setAstroDescription] = useState('');

  // Yoga & Wellness fields
  const [requestedProgram, setRequestedProgram] = useState('');
  const [preferredSchedule, setPreferredSchedule] = useState('');
  const [yogaDescription, setYogaDescription] = useState('');

  useEffect(() => {
    if (!accessToken || !canListServices) return;
    const controller = new AbortController();
    fetchAdminServices(accessToken, controller.signal)
      .then((list) => setServices(list))
      .catch(() => {});
    return () => controller.abort();
  }, [accessToken, canListServices]);

  const loadEnquiries = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetchAdminEnquiries(
          accessToken,
          {
            page,
            limit: 15,
            search: searchQuery || undefined,
            serviceSlug: serviceSlug || undefined,
            status: statusFilter || undefined,
            dateFrom: dateFrom || undefined,
            dateTo: dateTo || undefined
          },
          signal
        );
        setItems(res.data);
        setMeta(res.meta);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load enquiries');
      } finally {
        setLoading(false);
      }
    },
    [accessToken, page, searchQuery, serviceSlug, statusFilter, dateFrom, dateTo]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadEnquiries(controller.signal);
    return () => controller.abort();
  }, [loadEnquiries]);

  const handleApplySearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setServiceSlug('');
    setStatusFilter('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  const resetCreateForm = () => {
    setFormError(null);
    setNewServiceSlug('astrology');
    setGuestFullName('');
    setGuestPhoneE164('+91');
    setGuestEmail('');
    setGuestCity('');
    setPreferredLanguage('EN');
    setPriority('NORMAL');
    setMessage('');
    setConsultationType('JANMA_JATHAGAM');
    setBirthDate('');
    setBirthTime('');
    setBirthPlace('');
    setAstroDescription('');
    setRequestedProgram('');
    setPreferredSchedule('');
    setYogaDescription('');
  };

  const handleCreateSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accessToken) return;
    setFormError(null);

    if (guestFullName.trim().length < 2) {
      setFormError('Enter a valid full name (at least 2 characters).');
      return;
    }

    const payload: CreateEnquiryPayload = {
      serviceSlug: newServiceSlug,
      guestFullName: guestFullName.trim(),
      guestPhoneE164: guestPhoneE164.trim(),
      ...(guestEmail.trim() ? { guestEmail: guestEmail.trim() } : {}),
      ...(guestCity.trim() ? { guestCity: guestCity.trim() } : {}),
      preferredLanguage,
      source: 'ADMIN',
      priority,
      ...(message.trim() ? { message: message.trim() } : {})
    };

    if (newServiceSlug === 'astrology') {
      if (!birthDate || !birthPlace.trim()) {
        setFormError('Astrology enquiries require Birth Date and Birthplace.');
        return;
      }
      payload.astrologyDetails = {
        consultationType: consultationType || undefined,
        birthDate,
        birthTime: birthTime.trim() || undefined,
        birthPlace: birthPlace.trim(),
        requestDescription: astroDescription.trim() || undefined
      };
    }

    if (newServiceSlug === 'yoga-wellness') {
      if (!requestedProgram.trim() || !preferredSchedule.trim()) {
        setFormError('Yoga & Wellness enquiries require Requested Programme and Preferred Schedule.');
        return;
      }
      payload.yogaWellnessDetails = {
        requestedProgram: requestedProgram.trim(),
        preferredSchedule: preferredSchedule.trim(),
        enquiryDescription: yogaDescription.trim() || undefined
      };
    }

    setCreating(true);
    try {
      const created = await createAdminEnquiry(accessToken, payload);
      setShowCreate(false);
      resetCreateForm();
      setFeedback({
        type: 'success',
        text: `Enquiry ${created.referenceCode} logged with isolated unverified guest contact.`
      });
      setPage(1);
      await loadEnquiries();
    } catch (err) {
      setFormError(
        err instanceof ApiClientError ? err.message : 'Unable to create enquiry. Check inputs.'
      );
    } finally {
      setCreating(false);
    }
  };

  const hasActiveFilters = Boolean(searchQuery || serviceSlug || statusFilter || dateFrom || dateTo);
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.limit));

  return (
    <div className="page-stack">
      <PageHeader
        title="Enquiries"
        description="Unified pipeline across all 11 official services. Unverified guest contacts stay isolated from verified customers."
        actions={
          <>
            {canViewFollowUps && (
              <Link to="/follow-ups" className="ui-btn ui-btn--secondary ui-btn--md">
                <IconClock size={15} />
                <span>Follow-ups queue</span>
              </Link>
            )}
            {canCreate && (
              <Button
                variant="primary"
                onClick={() => {
                  resetCreateForm();
                  setShowCreate(true);
                }}
              >
                <IconPlus size={16} />
                <span>Log enquiry</span>
              </Button>
            )}
          </>
        }
      />

      {feedback && (
        <Alert tone={feedback.type} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      )}

      <Card>
        <form className="ui-filter-bar" onSubmit={handleApplySearch}>
          <SearchInput
            placeholder="Search name, phone (+91...), or reference code..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search enquiries"
          />

          <select
            className="ui-select ui-filter-control"
            value={serviceSlug}
            onChange={(e) => {
              setServiceSlug(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by service"
          >
            <option value="">All services</option>
            {services.map((svc) => (
              <option key={svc.slug} value={svc.slug}>
                {svc.name}
              </option>
            ))}
          </select>

          <select
            className="ui-select ui-filter-control"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {ENQUIRY_STATUSES.map((st) => (
              <option key={st} value={st}>
                {formatEnumLabel(st)}
              </option>
            ))}
          </select>

          <input
            type="date"
            className="ui-input ui-filter-control"
            value={dateFrom}
            aria-label="From date"
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
          />

          <input
            type="date"
            className="ui-input ui-filter-control"
            value={dateTo}
            aria-label="To date"
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
          />

          <Button type="submit" variant="primary" size="md">
            Apply
          </Button>
          {hasActiveFilters && (
            <Button variant="tertiary" size="md" onClick={handleResetFilters}>
              Reset
            </Button>
          )}
        </form>

        {loading && <TableSkeleton rows={6} cols={6} />}
        {!loading && error && <ErrorState message={error} onRetry={() => void loadEnquiries()} />}

        {!loading && !error && items.length === 0 && (
          <EmptyState
            icon={<IconInbox size={22} />}
            title="No enquiries found"
            description={
              hasActiveFilters
                ? 'Try clearing or broadening your search and date filters.'
                : 'New devotee submissions from the website or admin desk will appear here.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="secondary" size="sm" onClick={handleResetFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        )}

        {!loading && !error && items.length > 0 && (
          <>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Contact</th>
                    <th>Service</th>
                    <th>Status</th>
                    <th>Assigned</th>
                    <th>Follow-up</th>
                    <th className="col-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((enq) => {
                    const contactName = enq.isGuestEnquiry
                      ? enq.guestContact?.fullName
                      : enq.customer?.fullName;
                    const contactPhone = enq.isGuestEnquiry
                      ? enq.guestContact?.phoneE164
                      : enq.customer?.primaryPhoneE164;
                    const isOverdue =
                      enq.nextFollowUpAt !== null && new Date(enq.nextFollowUpAt) < new Date();

                    return (
                      <tr key={enq.id}>
                        <td>
                          <Link to={`/enquiries/${enq.id}`} className="ui-text-link">
                            <code>{enq.referenceCode}</code>
                          </Link>
                          <div className="ui-cell-sub tabular-nums">
                            {new Date(enq.createdAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td>
                          <div className="ui-cell-primary">{contactName ?? '—'}</div>
                          <div className="ui-cell-sub tabular-nums">
                            {contactPhone ?? '—'} ·{' '}
                            {enq.isGuestEnquiry ? 'Guest' : 'Verified customer'}
                          </div>
                        </td>
                        <td>
                          <div className="ui-cell-primary">{enq.service.name}</div>
                          {(enq.hasAstrologyDetails || enq.hasYogaWellnessDetails) && (
                            <div className="ui-cell-sub">
                              {enq.hasAstrologyDetails
                                ? 'Structured birth details'
                                : 'Programme & schedule details'}
                            </div>
                          )}
                        </td>
                        <td>
                          <div className="chip-row">
                            <Badge tone={getStatusTone(enq.status)} dot>
                              {formatEnumLabel(enq.status)}
                            </Badge>
                            {enq.priority !== 'NORMAL' && (
                              <Badge tone={getPriorityTone(enq.priority)}>
                                {formatEnumLabel(enq.priority)}
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className={enq.assignedTo ? 'ui-cell-primary' : 'ui-cell-sub'}>
                            {enq.assignedTo ? enq.assignedTo.fullName : 'Unassigned'}
                          </span>
                        </td>
                        <td>
                          {enq.nextFollowUpAt ? (
                            <Badge tone={isOverdue ? 'warning' : 'success'} dot>
                              {isOverdue ? 'Overdue · ' : ''}
                              {new Date(enq.nextFollowUpAt).toLocaleDateString()}
                            </Badge>
                          ) : (
                            <span className="ui-cell-sub">
                              {enq.followUpsCount > 0
                                ? `${enq.followUpsCount} logged`
                                : 'None scheduled'}
                            </span>
                          )}
                        </td>
                        <td className="col-right">
                          <div className="ui-cell-actions">
                            <Link
                              to={`/enquiries/${enq.id}`}
                              className="ui-btn ui-btn--secondary ui-btn--sm"
                            >
                              View
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <Pagination
              page={meta.page}
              totalPages={totalPages}
              totalItems={meta.total}
              itemLabel="enquiries"
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={showCreate}
        title="Log service enquiry"
        subtitle="Creates a tracked enquiry with isolated unverified guest contact details."
        size="lg"
        busy={creating}
        onClose={() => setShowCreate(false)}
        footer={
          <>
            <Button variant="secondary" disabled={creating} onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" form="create-enquiry-form" variant="primary" loading={creating}>
              {creating ? 'Creating...' : 'Create enquiry'}
            </Button>
          </>
        }
      >
        {formError && (
          <Alert tone="error" onDismiss={() => setFormError(null)}>
            {formError}
          </Alert>
        )}

        <form
          id="create-enquiry-form"
          className="ui-form-stack"
          style={{ marginTop: formError ? '1rem' : 0 }}
          onSubmit={(e) => void handleCreateSubmit(e)}
        >
          <div className="ui-form-grid-2">
            <Field label="Service" htmlFor="new-enq-service" required>
              <select
                id="new-enq-service"
                className="ui-select"
                value={newServiceSlug}
                onChange={(e) => setNewServiceSlug(e.target.value)}
                disabled={creating}
              >
                {services.length > 0 ? (
                  services.map((svc) => (
                    <option key={svc.slug} value={svc.slug}>
                      {svc.name}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="astrology">Astrology</option>
                    <option value="yoga-wellness">Yoga &amp; Wellness</option>
                  </>
                )}
              </select>
            </Field>

            <Field label="Priority" htmlFor="new-enq-priority">
              <select
                id="new-enq-priority"
                className="ui-select"
                value={priority}
                onChange={(e) => setPriority(e.target.value as EnquiryPriority)}
                disabled={creating}
              >
                <option value="LOW">Low</option>
                <option value="NORMAL">Normal</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </Field>
          </div>

          <div className="ui-form-grid-2">
            <Field label="Full name" htmlFor="new-enq-name" required>
              <input
                id="new-enq-name"
                type="text"
                className="ui-input"
                value={guestFullName}
                onChange={(e) => setGuestFullName(e.target.value)}
                required
                disabled={creating}
              />
            </Field>

            <Field
              label="Phone number (E.164)"
              htmlFor="new-enq-phone"
              required
              helperText="Include country code, e.g. +919876543210"
            >
              <input
                id="new-enq-phone"
                type="tel"
                className="ui-input"
                value={guestPhoneE164}
                onChange={(e) => setGuestPhoneE164(e.target.value)}
                placeholder="+919876543210"
                required
                disabled={creating}
              />
            </Field>
          </div>

          <div className="ui-form-grid-3">
            <Field label="Email" htmlFor="new-enq-email">
              <input
                id="new-enq-email"
                type="email"
                className="ui-input"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                disabled={creating}
              />
            </Field>

            <Field label="City" htmlFor="new-enq-city">
              <input
                id="new-enq-city"
                type="text"
                className="ui-input"
                value={guestCity}
                onChange={(e) => setGuestCity(e.target.value)}
                disabled={creating}
              />
            </Field>

            <Field label="Language" htmlFor="new-enq-lang">
              <select
                id="new-enq-lang"
                className="ui-select"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as 'EN' | 'TA' | 'HI')}
                disabled={creating}
              >
                <option value="EN">English</option>
                <option value="TA">Tamil</option>
                <option value="HI">Hindi</option>
              </select>
            </Field>
          </div>

          {newServiceSlug === 'astrology' && (
            <div className="ui-subpanel ui-form-stack">
              <h3 className="ui-subpanel-title">Astrology Birth Details (Protected PII)</h3>
              <div className="ui-form-grid-3">
                <Field label="Consultation type" htmlFor="new-astro-type">
                  <select
                    id="new-astro-type"
                    className="ui-select"
                    value={consultationType}
                    onChange={(e) => setConsultationType(e.target.value)}
                    disabled={creating}
                  >
                    <option value="JANMA_JATHAGAM">Janma Jathagam</option>
                    <option value="THIRUMANA_PORUTHAM">Thirumana Porutham</option>
                    <option value="DOSHA_PARIHARAM">Dosha Pariharam</option>
                    <option value="SUBHA_MUHURTHAM">Subha Muhurtham</option>
                    <option value="GENERAL">General Consultation</option>
                  </select>
                </Field>
                <Field label="Birth date" htmlFor="new-astro-dob" required>
                  <input
                    id="new-astro-dob"
                    type="date"
                    className="ui-input"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    required
                    disabled={creating}
                  />
                </Field>
                <Field label="Birth time" htmlFor="new-astro-time">
                  <input
                    id="new-astro-time"
                    type="time"
                    className="ui-input"
                    value={birthTime}
                    onChange={(e) => setBirthTime(e.target.value)}
                    disabled={creating}
                  />
                </Field>
              </div>
              <Field label="Birthplace" htmlFor="new-astro-place" required>
                <input
                  id="new-astro-place"
                  type="text"
                  className="ui-input"
                  value={birthPlace}
                  onChange={(e) => setBirthPlace(e.target.value)}
                  placeholder="City, State, Country"
                  required
                  disabled={creating}
                />
              </Field>
              <Field label="Consultation request" htmlFor="new-astro-desc">
                <textarea
                  id="new-astro-desc"
                  className="ui-textarea"
                  rows={2}
                  value={astroDescription}
                  onChange={(e) => setAstroDescription(e.target.value)}
                  disabled={creating}
                />
              </Field>
            </div>
          )}

          {newServiceSlug === 'yoga-wellness' && (
            <div className="ui-subpanel ui-form-stack">
              <h3 className="ui-subpanel-title">Yoga &amp; Wellness Programme Details</h3>
              <div className="ui-form-grid-2">
                <Field label="Requested programme" htmlFor="new-yoga-prog" required>
                  <input
                    id="new-yoga-prog"
                    type="text"
                    className="ui-input"
                    value={requestedProgram}
                    onChange={(e) => setRequestedProgram(e.target.value)}
                    placeholder="e.g. Classical Hatha Yoga"
                    required
                    disabled={creating}
                  />
                </Field>
                <Field label="Preferred schedule" htmlFor="new-yoga-sched" required>
                  <input
                    id="new-yoga-sched"
                    type="text"
                    className="ui-input"
                    value={preferredSchedule}
                    onChange={(e) => setPreferredSchedule(e.target.value)}
                    placeholder="e.g. Weekday Mornings 6–7 AM IST"
                    required
                    disabled={creating}
                  />
                </Field>
              </div>
              <Field label="Programme notes" htmlFor="new-yoga-desc">
                <textarea
                  id="new-yoga-desc"
                  className="ui-textarea"
                  rows={2}
                  value={yogaDescription}
                  onChange={(e) => setYogaDescription(e.target.value)}
                  disabled={creating}
                />
              </Field>
            </div>
          )}

          <Field label="General enquiry message" htmlFor="new-enq-msg">
            <textarea
              id="new-enq-msg"
              className="ui-textarea"
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Summary of the devotee's request..."
              disabled={creating}
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
