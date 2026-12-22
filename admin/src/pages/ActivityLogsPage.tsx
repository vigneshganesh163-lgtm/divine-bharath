import { useCallback, useEffect, useState } from 'react';
import {
  fetchAdminActivityLogs,
  type ActivityLogEntry,
  type ActivityLogsMeta
} from '../api/adminModules';
import { useAdminAuth } from '../auth/AdminAuthContext';
import { ErrorState } from '../components/ErrorState';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  IconActivity,
  PageHeader,
  Pagination,
  SearchInput,
  TableSkeleton
} from '../components/ui';

function formatAction(action: string): string {
  return action.replace(/_/g, ' ');
}

export function ActivityLogsPage() {
  const { accessToken } = useAdminAuth();

  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [meta, setMeta] = useState<ActivityLogsMeta>({
    page: 1,
    limit: 25,
    total: 0,
    filters: { modules: [], actions: [], actors: [] }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [actorId, setActorId] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadLogs = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetchAdminActivityLogs(
          accessToken,
          {
            page,
            limit: 25,
            actorId: actorId || undefined,
            module: moduleFilter || undefined,
            action: actionFilter || undefined,
            dateFrom: dateFrom || undefined,
            dateTo: dateTo || undefined,
            search: search.trim() || undefined
          },
          signal
        );
        setLogs(res.data);
        setMeta(res.meta);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load activity logs');
      } finally {
        setLoading(false);
      }
    },
    [accessToken, page, actorId, moduleFilter, actionFilter, dateFrom, dateTo, search]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadLogs(controller.signal);
    return () => controller.abort();
  }, [loadLogs]);

  const totalPages = Math.max(1, Math.ceil(meta.total / meta.limit));
  const hasFilters = Boolean(actorId || moduleFilter || actionFilter || dateFrom || dateTo || search);

  const resetFilters = () => {
    setActorId('');
    setModuleFilter('');
    setActionFilter('');
    setDateFrom('');
    setDateTo('');
    setSearch('');
    setPage(1);
  };

  return (
    <div className="page-stack">
      <PageHeader
        title="Activity Logs"
        description="Immutable audit trail of admin actions and public submissions. Secrets and Astrology birth details are redacted server-side."
        meta={<Badge tone="neutral">Read-Only</Badge>}
      />

      <Card>
        <div className="ui-filter-bar">
          <SearchInput
            placeholder="Search action, entity ID, or actor..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            aria-label="Search activity logs"
          />

          <select
            className="ui-select ui-filter-control"
            value={actorId}
            onChange={(e) => {
              setActorId(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by admin user"
          >
            <option value="">All actors</option>
            {meta.filters.actors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.fullName}
              </option>
            ))}
          </select>

          <select
            className="ui-select ui-filter-control"
            value={moduleFilter}
            onChange={(e) => {
              setModuleFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by module"
          >
            <option value="">All modules</option>
            {meta.filters.modules.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            className="ui-select ui-filter-control"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by action"
          >
            <option value="">All actions</option>
            {meta.filters.actions.map((a) => (
              <option key={a} value={a}>
                {formatAction(a)}
              </option>
            ))}
          </select>

          <input
            type="date"
            className="ui-input ui-filter-control"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            aria-label="From date"
          />

          <input
            type="date"
            className="ui-input ui-filter-control"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            aria-label="To date"
          />

          {hasFilters && (
            <Button variant="tertiary" size="md" onClick={resetFilters}>
              Reset
            </Button>
          )}
        </div>

        {loading && <TableSkeleton rows={6} cols={6} />}
        {!loading && error && (
          <ErrorState
            title="Could not load activity logs"
            message={error}
            onRetry={() => void loadLogs()}
          />
        )}

        {!loading && !error && logs.length === 0 && (
          <EmptyState
            icon={<IconActivity size={22} />}
            title="No audit entries found"
            description={
              hasFilters
                ? 'Try widening the date range or clearing active filters.'
                : 'Audit records will appear here as actions occur.'
            }
            action={
              hasFilters ? (
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        )}

        {!loading && !error && logs.length > 0 && (
          <>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Actor</th>
                    <th>Module</th>
                    <th>Action</th>
                    <th>Record</th>
                    <th>Metadata</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((entry) => {
                    const hasMeta = entry.beforeJson !== null || entry.afterJson !== null;
                    const isOpen = expandedId === entry.id;
                    return (
                      <tr key={entry.id}>
                        <td className="ui-cell-sub tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                          {new Date(entry.createdAt).toLocaleString()}
                        </td>
                        <td>
                          <div className="ui-cell-primary">
                            {entry.actor?.fullName ??
                              (entry.actorType === 'SYSTEM' ? 'Public / System' : entry.actorType)}
                          </div>
                          {entry.actor?.email && (
                            <div className="ui-cell-sub">{entry.actor.email}</div>
                          )}
                        </td>
                        <td>
                          <code>{entry.module}</code>
                        </td>
                        <td>
                          <Badge tone="neutral">{formatAction(entry.action)}</Badge>
                        </td>
                        <td>
                          <div className="ui-cell-primary">{entry.entityType}</div>
                          {entry.entityId && (
                            <div className="ui-cell-sub">
                              <code>{entry.entityId.slice(0, 18)}</code>
                            </div>
                          )}
                        </td>
                        <td>
                          {hasMeta ? (
                            <div>
                              <Button
                                variant="tertiary"
                                size="sm"
                                onClick={() => setExpandedId(isOpen ? null : entry.id)}
                              >
                                {isOpen ? 'Hide JSON' : 'Inspect'}
                              </Button>
                              {isOpen && (
                                <pre className="audit-json-preview">
                                  {JSON.stringify(
                                    {
                                      ...(entry.beforeJson ? { before: entry.beforeJson } : {}),
                                      ...(entry.afterJson ? { after: entry.afterJson } : {})
                                    },
                                    null,
                                    2
                                  )}
                                </pre>
                              )}
                            </div>
                          ) : (
                            <span className="ui-cell-sub">—</span>
                          )}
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
              itemLabel="entries"
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
    </div>
  );
}
