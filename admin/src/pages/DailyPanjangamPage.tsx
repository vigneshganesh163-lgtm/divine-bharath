import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  activatePanjangamOverride,
  fetchAdminPanjangamDrafts,
  fetchAdminPanjangamLocations,
  fetchAdminPanjangamPublicationDetail,
  fetchAdminPanjangamPublications,
  promotePanjangamResult,
  publishPanjangamDraftResult,
  revertPanjangamOverride,
  triggerPanjangamRecalculate,
  type AdminPanjangamDraftItem,
  type AdminPanjangamLocation,
  type AdminPanjangamPublicationDetail,
  type AdminPanjangamPublicationListItem,
  type PaginationMeta
} from '../api/panjangam';
import { useAdminAuth } from '../auth/AdminAuthContext';
import { LoadingState } from '../components/LoadingState';
import { ErrorState } from '../components/ErrorState';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Drawer,
  EmptyState,
  Field,
  IconRefresh,
  IconSun,
  PageHeader,
  Pagination,
  TableSkeleton,
  Tabs
} from '../components/ui';

function getTodayIstIso(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  return `${map.year}-${map.month}-${map.day}`;
}

export function DailyPanjangamPage() {
  const { accessToken, hasPermission } = useAdminAuth();
  const canManage = hasPermission('daily_panjangam:manage');
  const canPublish = hasPermission('daily_panjangam:publish');

  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [activeView, setActiveView] = useState<'published' | 'drafts'>('published');
  const [locations, setLocations] = useState<AdminPanjangamLocation[]>([]);
  const [publications, setPublications] = useState<AdminPanjangamPublicationListItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [drafts, setDrafts] = useState<AdminPanjangamDraftItem[]>([]);
  const [draftsMeta, setDraftsMeta] = useState<PaginationMeta | null>(null);
  const [draftPublishReason, setDraftPublishReason] = useState(
    'Verified astronomical output approved for public display'
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Filters
  const [locationCode, setLocationCode] = useState('');
  const [fromDate, setFromDate] = useState(() => getTodayIstIso());
  const [toDate, setToDate] = useState('');
  const [overriddenOnly, setOverriddenOnly] = useState(false);
  const [page, setPage] = useState(1);

  // Single calculation controls
  const [calcDate, setCalcDate] = useState(() => getTodayIstIso());
  const [calcLocation, setCalcLocation] = useState('IN-TN-MAA');
  const [calcForce, setCalcForce] = useState(false);
  const [calcBusy, setCalcBusy] = useState(false);

  // Selected detail drawer
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminPanjangamPublicationDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Override & promote form state
  const [overrideReason, setOverrideReason] = useState('');
  const [ovSunrise, setOvSunrise] = useState('');
  const [ovSunset, setOvSunset] = useState('');
  const [ovNoteEn, setOvNoteEn] = useState('');
  const [ovNoteTa, setOvNoteTa] = useState('');
  const [revertReason, setRevertReason] = useState('');
  const [promoteReason, setPromoteReason] = useState('');
  const [allowRollback, setAllowRollback] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) return;
      setLoading(true);
      setError(null);
      try {
        const [locs, pubsRes, draftsRes] = await Promise.all([
          fetchAdminPanjangamLocations(accessToken, signal),
          fetchAdminPanjangamPublications(
            accessToken,
            {
              locationCode: locationCode || undefined,
              fromDate: fromDate || undefined,
              toDate: toDate || undefined,
              overriddenOnly,
              page: activeView === 'published' ? page : 1,
              pageSize: 20
            },
            signal
          ),
          fetchAdminPanjangamDrafts(
            accessToken,
            {
              locationCode: locationCode || undefined,
              fromDate: fromDate || undefined,
              toDate: toDate || undefined,
              page: activeView === 'drafts' ? page : 1,
              pageSize: 20
            },
            signal
          )
        ]);
        setLocations(locs);
        setPublications(pubsRes.data);
        setMeta(pubsRes.meta ?? null);
        setDrafts(draftsRes.data);
        setDraftsMeta(draftsRes.meta ?? null);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load Daily Panchangam records');
      } finally {
        setLoading(false);
      }
    },
    [accessToken, activeView, locationCode, fromDate, toDate, overriddenOnly, page]
  );

  const loadDetail = useCallback(
    async (pubId: string) => {
      if (!accessToken) return;
      setDetailLoading(true);
      try {
        const d = await fetchAdminPanjangamPublicationDetail(accessToken, pubId);
        setDetail(d);
      } catch (err) {
        setFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Unable to load publication details'
        });
      } finally {
        setDetailLoading(false);
      }
    },
    [accessToken]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  useEffect(() => {
    if (selectedId) void loadDetail(selectedId);
    else setDetail(null);
  }, [selectedId, loadDetail]);

  const handleRollingSync = async () => {
    if (!accessToken || !canManage) return;
    setCalcBusy(true);
    setFeedback(null);
    try {
      const summary = await triggerPanjangamRecalculate(accessToken, {
        mode: 'ROLLING_WINDOW',
        daysBack: 1,
        daysAhead: 14,
        locationCode: locationCode || undefined,
        force: false,
        reason: 'Admin rolling 14-day Daily Panchangam sync'
      });
      setFeedback({
        type: 'success',
        text: `Draft calculation sync complete: ${String(summary.calculated ?? 0)} draft(s) stored, ${String(summary.deduplicated ?? 0)} already present, ${String(summary.failed ?? 0)} failed. Review Pending Drafts to publish explicitly.`
      });
      await loadData();
      if (selectedId) await loadDetail(selectedId);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Rolling sync failed'
      });
    } finally {
      setCalcBusy(false);
    }
  };

  const handlePublishDraft = async (draft: AdminPanjangamDraftItem) => {
    if (!accessToken || !canPublish) return;
    if (draftPublishReason.trim().length < 5) {
      setFeedback({
        type: 'error',
        text: 'Enter an audit reason (min 5 characters) before publishing a draft calculation.'
      });
      return;
    }
    setActionBusy(true);
    setFeedback(null);
    try {
      await publishPanjangamDraftResult(accessToken, draft.resultId, {
        reason: draftPublishReason.trim()
      });
      setFeedback({
        type: 'success',
        text: `Published Daily Panchangam for ${draft.location.nameEn} on ${draft.date}.`
      });
      await loadData();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to publish draft calculation'
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSingleCalculate = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !canManage) return;
    setCalcBusy(true);
    setFeedback(null);
    try {
      const res = await triggerPanjangamRecalculate(accessToken, {
        mode: 'SINGLE',
        date: calcDate,
        locationCode: calcLocation,
        force: calcForce,
        adminRequestId: `admin-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        reason: calcForce
          ? 'Admin forced recalculation (pending explicit promotion)'
          : 'Admin single-date draft calculation'
      });
      const keptExisting = Boolean(res.keptExistingPublication);
      setFeedback({
        type: 'success',
        text: keptExisting
          ? `New calculation stored for ${calcLocation} on ${calcDate}. Active publication preserved; inspect to promote.`
          : `Draft calculation stored for ${calcLocation} on ${calcDate}. Review in Pending Drafts to publish explicitly.`
      });
      await loadData();
      if (selectedId) await loadDetail(selectedId);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Calculation failed'
      });
    } finally {
      setCalcBusy(false);
    }
  };

  const handleApplyOverride = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !detail || !canManage) return;
    const overridePayload: Record<string, unknown> = {};
    if (ovSunrise.trim()) overridePayload.sunriseLocalHHMM = ovSunrise.trim();
    if (ovSunset.trim()) overridePayload.sunsetLocalHHMM = ovSunset.trim();
    if (ovNoteEn.trim()) overridePayload.editorialNoteEn = ovNoteEn.trim();
    if (ovNoteTa.trim()) overridePayload.editorialNoteTa = ovNoteTa.trim();

    if (Object.keys(overridePayload).length === 0) {
      setFeedback({ type: 'error', text: 'Enter at least one override field before saving.' });
      return;
    }

    setActionBusy(true);
    setFeedback(null);
    try {
      await activatePanjangamOverride(accessToken, detail.id, {
        expectedVersion: detail.version,
        reason: overrideReason.trim(),
        overridePayload
      });
      setOverrideReason('');
      setOvSunrise('');
      setOvSunset('');
      setOvNoteEn('');
      setOvNoteTa('');
      setFeedback({ type: 'success', text: 'Audited manual override activated.' });
      await loadData();
      await loadDetail(detail.id);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to apply override'
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleRevertOverride = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !detail || !canPublish) return;
    setActionBusy(true);
    setFeedback(null);
    try {
      await revertPanjangamOverride(accessToken, detail.id, {
        expectedVersion: detail.version,
        reason: revertReason.trim()
      });
      setRevertReason('');
      setFeedback({
        type: 'success',
        text: 'Manual override reverted and latest validated calculation restored.'
      });
      await loadData();
      await loadDetail(detail.id);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to revert override'
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handlePromote = async (resultId: string) => {
    if (!accessToken || !detail || !canPublish) return;
    if (promoteReason.trim().length < 5) {
      setFeedback({
        type: 'error',
        text: 'Enter an audit reason (min 5 characters) before promoting a calculation run.'
      });
      return;
    }
    setActionBusy(true);
    setFeedback(null);
    try {
      await promotePanjangamResult(accessToken, detail.id, {
        resultId,
        expectedVersion: detail.version,
        reason: promoteReason.trim(),
        allowHistoricalRollback: allowRollback
      });
      setPromoteReason('');
      setAllowRollback(false);
      setFeedback({ type: 'success', text: 'Calculation run promoted to active publication.' });
      await loadData();
      await loadDetail(detail.id);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to promote calculation result'
      });
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="page-stack">
      <PageHeader
        title="Daily Panchangam"
        description="Thirukanitha · IAE True Lahiri · astronomy-engine@2.1.19 across 4 visitor-selected Tamil Nadu locations."
        actions={
          <>
            <Tabs<'en' | 'ta'>
              ariaLabel="Panchangam preview language"
              value={lang}
              onChange={setLang}
              options={[
                { value: 'en', label: 'English' },
                { value: 'ta', label: 'தமிழ்' }
              ]}
            />
            {canManage && (
              <Button variant="primary" loading={calcBusy} onClick={() => void handleRollingSync()}>
                <IconRefresh size={14} />
                <span>{calcBusy ? 'Syncing...' : 'Sync 14 days'}</span>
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

      {canManage && (
        <Card padding="sm">
          <CardHeader
            title="Calculate or Force-Recalculate Date"
            description="Calculations are stored as draft candidates and never auto-published; an administrator with daily_panjangam:publish must review and publish or promote."
          />
          <form onSubmit={(e) => void handleSingleCalculate(e)} className="ui-form-grid-3">
            <Field label="Date (IST)" htmlFor="pan-calc-date" required>
              <input
                id="pan-calc-date"
                type="date"
                className="ui-input"
                value={calcDate}
                onChange={(e) => setCalcDate(e.target.value)}
                required
              />
            </Field>
            <Field label="Location" htmlFor="pan-calc-loc" required>
              <select
                id="pan-calc-loc"
                className="ui-select"
                value={calcLocation}
                onChange={(e) => setCalcLocation(e.target.value)}
              >
                {locations.map((loc) => (
                  <option key={loc.code} value={loc.code}>
                    {loc.nameEn} ({loc.nameTa})
                  </option>
                ))}
              </select>
            </Field>
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <label className="ui-checkbox-label">
                <input
                  type="checkbox"
                  checked={calcForce}
                  onChange={(e) => setCalcForce(e.target.checked)}
                />
                <span>Force new version</span>
              </label>
              <Button type="submit" variant="secondary" loading={calcBusy}>
                Run calculation
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card>
        <div className="ui-filter-bar">
          <Tabs<'published' | 'drafts'>
            ariaLabel="Daily Panchangam view"
            value={activeView}
            onChange={(nextView) => {
              setActiveView(nextView);
              setPage(1);
            }}
            options={[
              { value: 'published', label: `Published (${meta?.total ?? publications.length})` },
              { value: 'drafts', label: `Pending Drafts (${draftsMeta?.total ?? drafts.length})` }
            ]}
          />

          <select
            className="ui-select ui-filter-control"
            aria-label="Filter by location"
            value={locationCode}
            onChange={(e) => {
              setLocationCode(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All 4 locations</option>
            {locations.map((loc) => (
              <option key={loc.code} value={loc.code}>
                {lang === 'ta' ? loc.nameTa : loc.nameEn}
              </option>
            ))}
          </select>

          <input
            type="date"
            className="ui-input ui-filter-control"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
          />

          <input
            type="date"
            className="ui-input ui-filter-control"
            aria-label="To date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
          />

          {activeView === 'published' && (
            <label className="ui-checkbox-label">
              <input
                type="checkbox"
                checked={overriddenOnly}
                onChange={(e) => {
                  setOverriddenOnly(e.target.checked);
                  setPage(1);
                }}
              />
              <span>Overridden only</span>
            </label>
          )}

          <span className="ui-filter-meta tabular-nums">
            {activeView === 'published'
              ? `${meta?.total ?? publications.length} publication(s)`
              : `${draftsMeta?.total ?? drafts.length} pending draft(s)`}
          </span>
        </div>

        {loading && <TableSkeleton rows={6} cols={7} />}
        {!loading && error && (
          <ErrorState
            title="Could not load Daily Panchangam"
            message={error}
            onRetry={() => void loadData()}
          />
        )}

        {!loading && !error && activeView === 'drafts' && drafts.length === 0 && (
          <EmptyState
            icon={<IconSun size={22} />}
            title="No pending draft calculations"
            description="Run Sync 14 days or calculate a specific date to stage astronomical drafts for review."
          />
        )}

        {!loading && !error && activeView === 'drafts' && drafts.length > 0 && (
          <>
            {canPublish && (
              <div className="ui-subpanel" style={{ marginBottom: '0.75rem' }}>
                <Field label="Publication audit reason" htmlFor="pan-draft-publish-reason" required>
                  <input
                    id="pan-draft-publish-reason"
                    type="text"
                    className="ui-input"
                    minLength={5}
                    placeholder="Document review approval before publishing a draft (min 5 chars)"
                    value={draftPublishReason}
                    onChange={(e) => setDraftPublishReason(e.target.value)}
                  />
                </Field>
              </div>
            )}

            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Location</th>
                    <th>Vara</th>
                    <th>Sunrise / Sunset</th>
                    <th>Tithi &amp; Nakshatra</th>
                    <th>Rahu Kalam</th>
                    <th>Source</th>
                    <th className="col-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {drafts.map((draft) => (
                    <tr key={draft.resultId}>
                      <td className="tabular-nums">
                        <div className="ui-cell-primary">{draft.date}</div>
                        <div className="ui-cell-sub">Token #{draft.fencingToken}</div>
                      </td>
                      <td>{lang === 'ta' ? draft.location.nameTa : draft.location.nameEn}</td>
                      <td>{draft.summary.vara.label[lang]}</td>
                      <td className="tabular-nums">
                        {draft.summary.sunriseLocalHHMM} / {draft.summary.sunsetLocalHHMM}
                      </td>
                      <td>
                        <div className="ui-cell-primary">{draft.summary.tithi[lang]}</div>
                        <div className="ui-cell-sub">{draft.summary.nakshatra[lang]}</div>
                      </td>
                      <td className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                        {draft.summary.rahuKalam.startLocalHHMM} – {draft.summary.rahuKalam.endLocalHHMM}
                      </td>
                      <td>
                        <Badge tone="neutral" dot>
                          Draft ({draft.triggerSource})
                        </Badge>
                      </td>
                      <td className="col-right">
                        <div className="ui-cell-actions">
                          {canPublish ? (
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={actionBusy}
                              onClick={() => void handlePublishDraft(draft)}
                            >
                              Publish
                            </Button>
                          ) : (
                            <span className="ui-cell-sub">Requires publish permission</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {draftsMeta && draftsMeta.totalPages > 1 && (
              <Pagination
                page={draftsMeta.page}
                totalPages={draftsMeta.totalPages}
                totalItems={draftsMeta.total}
                itemLabel="drafts"
                onPageChange={setPage}
              />
            )}
          </>
        )}

        {!loading && !error && activeView === 'published' && publications.length === 0 && (
          <EmptyState
            icon={<IconSun size={22} />}
            title="No validated publications found"
            description="Adjust your date or location filter, or review Pending Drafts to publish calculated dates."
          />
        )}

        {!loading && !error && activeView === 'published' && publications.length > 0 && (
          <>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Location</th>
                    <th>Vara</th>
                    <th>Sunrise / Sunset</th>
                    <th>Tithi &amp; Nakshatra</th>
                    <th>Rahu Kalam</th>
                    <th>Status</th>
                    <th className="col-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {publications.map((pub) => (
                    <tr key={pub.id} className={selectedId === pub.id ? 'is-selected' : ''}>
                      <td className="tabular-nums">
                        <div className="ui-cell-primary">{pub.date}</div>
                        <div className="ui-cell-sub">v{pub.version}</div>
                      </td>
                      <td>{lang === 'ta' ? pub.location.nameTa : pub.location.nameEn}</td>
                      <td>{pub.summary.vara.label[lang]}</td>
                      <td className="tabular-nums">
                        {pub.summary.sunriseLocalHHMM} / {pub.summary.sunsetLocalHHMM}
                      </td>
                      <td>
                        <div className="ui-cell-primary">{pub.summary.tithi[lang]}</div>
                        <div className="ui-cell-sub">{pub.summary.nakshatra[lang]}</div>
                      </td>
                      <td className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>
                        {pub.summary.rahuKalam.startLocalHHMM} – {pub.summary.rahuKalam.endLocalHHMM}
                      </td>
                      <td>
                        <Badge tone={pub.isOverridden ? 'gold' : 'success'} dot>
                          {pub.isOverridden ? 'Overridden' : 'Published'}
                        </Badge>
                      </td>
                      <td className="col-right">
                        <div className="ui-cell-actions">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setSelectedId(pub.id)}
                          >
                            Inspect
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {meta && meta.totalPages > 1 && (
              <Pagination
                page={meta.page}
                totalPages={meta.totalPages}
                totalItems={meta.total}
                itemLabel="publications"
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </Card>

      <Drawer
        open={Boolean(selectedId)}
        title={
          detail
            ? `${detail.date} · ${lang === 'ta' ? detail.location.nameTa : detail.location.nameEn}`
            : 'Publication Detail'
        }
        subtitle={
          detail
            ? `${detail.calculationProfile} · Version ${detail.version} · Fencing #${detail.lastAppliedFencingToken}`
            : undefined
        }
        headerMeta={
          detail ? (
            <Badge tone={detail.isOverridden ? 'gold' : 'success'} dot>
              {detail.isOverridden ? 'Manual Override Active' : 'Published Astronomical Output'}
            </Badge>
          ) : undefined
        }
        onClose={() => setSelectedId(null)}
      >
        {detailLoading || !detail ? (
          <LoadingState label="Loading publication audit details..." />
        ) : (
          <>
            <dl className="ui-kv-grid">
              <div className="ui-kv-item">
                <dt>Vara</dt>
                <dd>
                  {detail.effectivePayload.vara.label[lang]} ({detail.effectivePayload.vara.sanskrit})
                </dd>
              </div>
              <div className="ui-kv-item">
                <dt>Sunrise / Sunset (IST)</dt>
                <dd className="tabular-nums">
                  {detail.effectivePayload.sunrise.localHHMM} / {detail.effectivePayload.sunset.localHHMM}
                </dd>
              </div>
              <div className="ui-kv-item">
                <dt>Tithi</dt>
                <dd>
                  {detail.effectivePayload.tithi.label[lang]} (until{' '}
                  {detail.effectivePayload.tithi.endsAtLocalHHMM})
                </dd>
              </div>
              <div className="ui-kv-item">
                <dt>Nakshatra</dt>
                <dd>
                  {detail.effectivePayload.nakshatra.label[lang]} (until{' '}
                  {detail.effectivePayload.nakshatra.endsAtLocalHHMM})
                </dd>
              </div>
              <div className="ui-kv-item">
                <dt>Yoga</dt>
                <dd>
                  {detail.effectivePayload.yoga.label[lang]} (until{' '}
                  {detail.effectivePayload.yoga.endsAtLocalHHMM})
                </dd>
              </div>
              <div className="ui-kv-item">
                <dt>Karana</dt>
                <dd>
                  {detail.effectivePayload.karana.label[lang]} (until{' '}
                  {detail.effectivePayload.karana.endsAtLocalHHMM})
                </dd>
              </div>
              <div className="ui-kv-item">
                <dt>Rahu Kalam</dt>
                <dd className="tabular-nums">
                  {detail.effectivePayload.timings.rahuKalam.startLocalHHMM} –{' '}
                  {detail.effectivePayload.timings.rahuKalam.endLocalHHMM}
                </dd>
              </div>
              <div className="ui-kv-item">
                <dt>Yamagandam</dt>
                <dd className="tabular-nums">
                  {detail.effectivePayload.timings.yamagandam.startLocalHHMM} –{' '}
                  {detail.effectivePayload.timings.yamagandam.endLocalHHMM}
                </dd>
              </div>
              <div className="ui-kv-item">
                <dt>Gulikai</dt>
                <dd className="tabular-nums">
                  {detail.effectivePayload.timings.gulikai.startLocalHHMM} –{' '}
                  {detail.effectivePayload.timings.gulikai.endLocalHHMM}
                </dd>
              </div>
              <div className="ui-kv-item">
                <dt>Ayanamsa</dt>
                <dd className="tabular-nums">
                  {detail.effectivePayload.ayanamsa.name} ({detail.effectivePayload.ayanamsa.degreesAtSunrise}°)
                </dd>
              </div>
            </dl>

            {detail.activeOverride && (
              <div className="ui-subpanel ui-form-stack">
                <Alert tone="warning" title="Active Manual Override">
                  {detail.activeOverride.reason} — by{' '}
                  {detail.activeOverride.createdBy?.fullName ?? 'Admin'} (
                  {new Date(detail.activeOverride.createdAt).toLocaleString()})
                </Alert>
                {canPublish && (
                  <form className="ui-form-stack" onSubmit={(e) => void handleRevertOverride(e)}>
                    <Field label="Reversion audit reason" htmlFor="pan-revert-reason" required>
                      <input
                        id="pan-revert-reason"
                        type="text"
                        className="ui-input"
                        placeholder="Min 5 characters"
                        value={revertReason}
                        onChange={(e) => setRevertReason(e.target.value)}
                        required
                        minLength={5}
                      />
                    </Field>
                    <div>
                      <Button type="submit" variant="destructive" size="sm" loading={actionBusy}>
                        Revert override &amp; restore calculation
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {canManage && (
              <div className="ui-subpanel">
                <h3 className="ui-subpanel-title">Apply Audited Manual Override</h3>
                <form className="ui-form-stack" onSubmit={(e) => void handleApplyOverride(e)}>
                  <div className="ui-form-grid-2">
                    <Field label="Sunrise override (HH:MM)" htmlFor="pan-ov-sr">
                      <input
                        id="pan-ov-sr"
                        type="text"
                        className="ui-input"
                        placeholder="e.g. 06:24"
                        value={ovSunrise}
                        onChange={(e) => setOvSunrise(e.target.value)}
                      />
                    </Field>
                    <Field label="Sunset override (HH:MM)" htmlFor="pan-ov-ss">
                      <input
                        id="pan-ov-ss"
                        type="text"
                        className="ui-input"
                        placeholder="e.g. 17:48"
                        value={ovSunset}
                        onChange={(e) => setOvSunset(e.target.value)}
                      />
                    </Field>
                    <Field label="Editorial note (English)" htmlFor="pan-ov-en">
                      <input
                        id="pan-ov-en"
                        type="text"
                        className="ui-input"
                        value={ovNoteEn}
                        onChange={(e) => setOvNoteEn(e.target.value)}
                      />
                    </Field>
                    <Field label="Editorial note (தமிழ்)" htmlFor="pan-ov-ta">
                      <input
                        id="pan-ov-ta"
                        type="text"
                        className="ui-input"
                        value={ovNoteTa}
                        onChange={(e) => setOvNoteTa(e.target.value)}
                      />
                    </Field>
                  </div>
                  <Field label="Mandatory audit reason" htmlFor="pan-ov-reason" required>
                    <input
                      id="pan-ov-reason"
                      type="text"
                      className="ui-input"
                      required
                      minLength={5}
                      placeholder="Document why this override is required"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                    />
                  </Field>
                  <div>
                    <Button type="submit" variant="primary" size="sm" loading={actionBusy}>
                      Activate override
                    </Button>
                  </div>
                </form>
              </div>
            )}

            <div>
              <h3 className="ui-subpanel-title">
                Calculation Runs ({detail.calculationHistory.length})
              </h3>
              {canPublish && !detail.activeOverride && detail.calculationHistory.length > 1 && (
                <div className="ui-subpanel ui-form-stack" style={{ marginBottom: '0.75rem' }}>
                  <Field label="Promotion audit reason" htmlFor="pan-promote-reason">
                    <input
                      id="pan-promote-reason"
                      type="text"
                      className="ui-input"
                      placeholder="Required before promoting a run (min 5 chars)"
                      value={promoteReason}
                      onChange={(e) => setPromoteReason(e.target.value)}
                    />
                  </Field>
                  <label className="ui-checkbox-label">
                    <input
                      type="checkbox"
                      checked={allowRollback}
                      onChange={(e) => setAllowRollback(e.target.checked)}
                    />
                    <span>Allow historical rollback to older generation</span>
                  </label>
                </div>
              )}
              <div className="ui-table-wrap">
                <table className="ui-table">
                  <thead>
                    <tr>
                      <th>Status</th>
                      <th>Engine</th>
                      <th>Token</th>
                      <th className="col-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.calculationHistory.map((run) => (
                      <tr key={run.id}>
                        <td>
                          <div className="chip-row">
                            <Badge tone={run.status === 'SUCCEEDED' ? 'success' : 'danger'} dot>
                              {run.status}
                            </Badge>
                            {run.isActive && <Badge tone="gold">Active</Badge>}
                          </div>
                        </td>
                        <td>
                          <div className="ui-cell-primary">{run.engineVersion}</div>
                          <div className="ui-cell-sub tabular-nums">
                            {new Date(run.calculatedAt).toLocaleString()}
                          </div>
                        </td>
                        <td className="tabular-nums">#{run.fencingToken}</td>
                        <td className="col-right">
                          {!run.isActive &&
                          run.status === 'SUCCEEDED' &&
                          canPublish &&
                          !detail.activeOverride ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={actionBusy}
                              onClick={() => void handlePromote(run.id)}
                            >
                              Promote
                            </Button>
                          ) : (
                            <span className="ui-cell-sub">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="ui-subpanel-title">Publication Audit Events ({detail.events.length})</h3>
              <ul className="ui-timeline">
                {detail.events.map((ev) => (
                  <li key={ev.id} className="ui-timeline-item">
                    <div className="ui-timeline-top">
                      <code>{ev.eventType}</code>
                      <Badge tone="neutral">v{ev.publicationVersion}</Badge>
                    </div>
                    {ev.reason && <p className="ui-timeline-body">{ev.reason}</p>}
                    <div className="ui-timeline-meta tabular-nums">
                      {ev.actor ? ev.actor.fullName : ev.actorType} ·{' '}
                      {new Date(ev.createdAt).toLocaleString()}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </Drawer>
    </div>
  );
}
