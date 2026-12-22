import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchAdminCustomerDetail,
  fetchAdminCustomers,
  type VerifiedCustomerDetail,
  type VerifiedCustomerListItem
} from '../api/adminModules';
import { useAdminAuth } from '../auth/AdminAuthContext';
import { LoadingState } from '../components/LoadingState';
import { ErrorState } from '../components/ErrorState';
import {
  Alert,
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  IconUsers,
  PageHeader,
  Pagination,
  SearchInput,
  TableSkeleton
} from '../components/ui';

export function CustomersPage() {
  const { accessToken, hasPermission } = useAdminAuth();
  const canViewEnquiries = hasPermission('enquiries:view');

  const [customers, setCustomers] = useState<VerifiedCustomerListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [isolatedGuestCount, setIsolatedGuestCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<VerifiedCustomerDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const loadCustomers = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetchAdminCustomers(
          accessToken,
          { page, limit: 20, search: search.trim() || undefined },
          signal
        );
        setCustomers(res.data);
        setTotal(res.meta.total);
        setIsolatedGuestCount(res.meta.isolatedGuestEnquiriesCount);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load verified customers');
      } finally {
        setLoading(false);
      }
    },
    [accessToken, page, search]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadCustomers(controller.signal);
    return () => controller.abort();
  }, [loadCustomers]);

  const openCustomerDetail = async (id: string) => {
    if (!accessToken) return;
    setDrawerOpen(true);
    setSelectedDetail(null);
    setLoadingDetail(true);
    setDetailError(null);
    try {
      const detail = await fetchAdminCustomerDetail(accessToken, id);
      setSelectedDetail(detail);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Failed to load customer details');
    } finally {
      setLoadingDetail(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="page-stack">
      <PageHeader
        title="Customers"
        description="Phone-verified devotee profiles. Unverified guest enquiries remain strictly isolated and are never auto-merged."
        meta={
          <Badge tone="neutral">
            {isolatedGuestCount} isolated guest {isolatedGuestCount === 1 ? 'enquiry' : 'enquiries'}
          </Badge>
        }
        actions={
          canViewEnquiries ? (
            <Link to="/enquiries" className="ui-btn ui-btn--secondary ui-btn--md">
              View guest enquiries
            </Link>
          ) : undefined
        }
      />

      <Card>
        <div className="ui-filter-bar">
          <SearchInput
            placeholder="Search verified customers by name, phone, email, or city..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            aria-label="Search verified customers"
          />
          <span className="ui-filter-meta tabular-nums">{total} verified customer(s)</span>
        </div>

        {loading && <TableSkeleton rows={5} cols={6} />}
        {!loading && error && (
          <ErrorState
            title="Could not load customers"
            message={error}
            onRetry={() => void loadCustomers()}
          />
        )}

        {!loading && !error && customers.length === 0 && (
          <EmptyState
            icon={<IconUsers size={22} />}
            title={search ? 'No matching verified customers' : 'No verified customers yet'}
            description={
              search
                ? 'Try searching with a different name, phone number, email, or city.'
                : `Public devotee OTP verification is scheduled for a later phase. Currently ${isolatedGuestCount} public submissions remain isolated in Enquiries.`
            }
          />
        )}

        {!loading && !error && customers.length > 0 && (
          <>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Verified Phone</th>
                    <th>Email</th>
                    <th>City</th>
                    <th>Enquiries</th>
                    <th>Last Activity</th>
                    <th className="col-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.id} className={selectedDetail?.id === c.id ? 'is-selected' : ''}>
                      <td>
                        <div className="ui-cell-primary">{c.fullName ?? 'Unnamed Devotee'}</div>
                        <div className="ui-cell-sub">Language: {c.preferredLanguage}</div>
                      </td>
                      <td>
                        <div className="tabular-nums">
                          <code>{c.primaryPhoneE164 ?? '—'}</code>
                        </div>
                        <div style={{ marginTop: '0.2rem' }}>
                          <Badge tone="success" dot>
                            Phone Verified
                          </Badge>
                        </div>
                      </td>
                      <td>{c.email ?? '—'}</td>
                      <td>{c.city ?? '—'}</td>
                      <td className="tabular-nums">{c.enquiriesCount}</td>
                      <td className="ui-cell-sub tabular-nums">
                        {c.lastEnquiryAt ? new Date(c.lastEnquiryAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="col-right">
                        <div className="ui-cell-actions">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => void openCustomerDetail(c.id)}
                          >
                            View profile
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {total > 20 && (
              <Pagination
                page={page}
                totalPages={totalPages}
                totalItems={total}
                itemLabel="customers"
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </Card>

      <Drawer
        open={drawerOpen}
        title={selectedDetail?.fullName ?? 'Customer Profile'}
        subtitle={selectedDetail?.primaryPhoneE164 ?? undefined}
        headerMeta={<Badge tone="success" dot>Verified Customer</Badge>}
        onClose={() => setDrawerOpen(false)}
      >
        {loadingDetail && <LoadingState label="Loading customer profile and enquiry history..." />}
        {detailError && <Alert tone="error">{detailError}</Alert>}
        {selectedDetail && !loadingDetail && (
          <>
            <dl className="ui-kv-grid">
              <div className="ui-kv-item">
                <dt>Verified Phone (E.164)</dt>
                <dd className="tabular-nums">{selectedDetail.primaryPhoneE164 ?? '—'}</dd>
              </div>
              <div className="ui-kv-item">
                <dt>Email</dt>
                <dd>{selectedDetail.email ?? '—'}</dd>
              </div>
              <div className="ui-kv-item">
                <dt>City</dt>
                <dd>{selectedDetail.city ?? '—'}</dd>
              </div>
              <div className="ui-kv-item">
                <dt>Privacy Consent</dt>
                <dd>
                  {selectedDetail.privacyNoticeVersion
                    ? `${selectedDetail.privacyNoticeVersion}${
                        selectedDetail.consentAcceptedAt
                          ? ` (${new Date(selectedDetail.consentAcceptedAt).toLocaleDateString()})`
                          : ''
                      }`
                    : 'Not recorded'}
                </dd>
              </div>
            </dl>

            <div>
              <h3 className="ui-subpanel-title">
                Linked Enquiries ({selectedDetail.enquiries.length})
              </h3>
              {selectedDetail.enquiries.length === 0 ? (
                <p className="ui-card-desc">No enquiries linked to this verified customer yet.</p>
              ) : (
                <div className="ui-form-stack">
                  {selectedDetail.enquiries.map((enq) => (
                    <div key={enq.id} className="ui-subpanel">
                      <div className="ui-timeline-top">
                        <div>
                          <strong>{enq.referenceCode}</strong> · {enq.service.name}
                          <div className="ui-cell-sub tabular-nums">
                            {new Date(enq.createdAt).toLocaleString()} · {enq.source} ·{' '}
                            {enq.followUpsCount} follow-up(s)
                          </div>
                        </div>
                        <div className="chip-row">
                          <Badge tone="neutral">{enq.status}</Badge>
                          {canViewEnquiries && (
                            <Link
                              to={`/enquiries/${enq.id}`}
                              className="ui-btn ui-btn--secondary ui-btn--sm"
                            >
                              Open
                            </Link>
                          )}
                        </div>
                      </div>
                      {enq.message && (
                        <p className="ui-timeline-body" style={{ marginTop: '0.5rem' }}>
                          {enq.message}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </Drawer>
    </div>
  );
}
