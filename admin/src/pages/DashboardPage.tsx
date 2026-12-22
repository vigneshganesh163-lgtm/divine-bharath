import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchAdminDashboard, type AdminDashboardData } from '../api/adminModules';
import { useAdminAuth } from '../auth/AdminAuthContext';
import { ErrorState } from '../components/ErrorState';
import {
  Badge,
  Button,
  Card,
  CardGridSkeleton,
  CardHeader,
  EmptyState,
  IconActivity,
  IconRefresh,
  PageHeader,
  StatCard
} from '../components/ui';

function formatActionLabel(action: string): string {
  return action.replace(/_/g, ' ');
}

export function DashboardPage() {
  const { accessToken, admin, hasPermission } = useAdminAuth();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetchAdminDashboard(accessToken, signal);
        setData(res);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load dashboard metrics');
      } finally {
        setLoading(false);
      }
    },
    [accessToken]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDashboard(controller.signal);
    return () => controller.abort();
  }, [loadDashboard]);

  const canViewEnquiries = hasPermission('enquiries:view');
  const canViewFollowUps = hasPermission('follow_ups:view');
  const canViewCustomers = hasPermission('customers:view');
  const canViewUsers = hasPermission('user_management:view');
  const canViewLogs = hasPermission('activity_logs:view');

  if (loading && !data) {
    return (
      <div className="page-stack">
        <PageHeader
          title="Dashboard"
          description="Live overview of enquiries, follow-ups, services, and administrative activity."
        />
        <CardGridSkeleton count={8} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="page-stack">
        <PageHeader title="Dashboard" />
        <ErrorState
          title="Could not load dashboard"
          message={error ?? 'No dashboard data returned'}
          onRetry={() => void loadDashboard()}
        />
      </div>
    );
  }

  const pendingEnquiriesCount =
    data.enquiries.assigned + data.enquiries.inProgress + data.enquiries.confirmed;
  const maxServiceCount = Math.max(1, ...data.breakdownByService.map((s) => s.enquiryCount));

  return (
    <div className="page-stack">
      <PageHeader
        title={`Welcome back, ${admin?.fullName.split(' ')[0] ?? 'Admin'}`}
        description="Live operational snapshot across all 11 official Divine Bharat services."
        actions={
          <>
            <span className="ui-pagination-meta tabular-nums">
              Updated {new Date(data.generatedAt).toLocaleTimeString()}
            </span>
            <Button
              variant="secondary"
              size="sm"
              loading={loading}
              onClick={() => void loadDashboard()}
            >
              <IconRefresh size={14} />
              <span>Refresh</span>
            </Button>
          </>
        }
      />

      {/* Actionable KPI Grid */}
      <div className="ui-kpi-grid">
        <StatCard
          label="Total Enquiries"
          value={data.enquiries.total}
          meta={`Across ${data.summary.totalServicesCount} official services`}
          to={canViewEnquiries ? '/enquiries' : undefined}
        />
        <StatCard
          label="New Enquiries"
          value={data.enquiries.new}
          meta="Awaiting triage or assignment"
          tone={data.enquiries.new > 0 ? 'brand' : 'default'}
          to={canViewEnquiries ? '/enquiries?status=NEW' : undefined}
        />
        <StatCard
          label="Pending & Active"
          value={pendingEnquiriesCount}
          meta={`Assigned ${data.enquiries.assigned} · In progress ${data.enquiries.inProgress} · Confirmed ${data.enquiries.confirmed}`}
          to={canViewEnquiries ? '/enquiries?status=ASSIGNED' : undefined}
        />
        <StatCard
          label="Completed"
          value={data.enquiries.completed}
          meta={`Cancelled: ${data.enquiries.cancelled}`}
          tone="success"
          to={canViewEnquiries ? '/enquiries?status=COMPLETED' : undefined}
        />
        <StatCard
          label="Overdue Follow-ups"
          value={data.followUps.overdue}
          meta={data.followUps.overdue > 0 ? 'Requires immediate outreach' : 'Queue is up to date'}
          tone={data.followUps.overdue > 0 ? 'danger' : 'default'}
          to={canViewFollowUps ? '/follow-ups?bucket=overdue' : undefined}
        />
        <StatCard
          label="Upcoming Follow-ups"
          value={data.followUps.upcoming}
          meta={`Completed: ${data.followUps.completed}`}
          to={canViewFollowUps ? '/follow-ups?bucket=upcoming' : undefined}
        />
        <StatCard
          label="Verified Customers"
          value={data.summary.verifiedCustomersCount}
          meta="Phone-verified devotee accounts"
          to={canViewCustomers ? '/customers' : undefined}
        />
        <StatCard
          label="Active Administrators"
          value={data.summary.activeAdminUsersCount}
          meta="RBAC-governed console accounts"
          to={canViewUsers ? '/user-management' : undefined}
        />
      </div>

      {/* Service Breakdown & Recent Activity */}
      <div className="dashboard-two-col">
        <Card>
          <CardHeader
            title="Enquiries by Service"
            description="Distribution across all 11 official Divine Bharat services."
            actions={
              canViewEnquiries ? (
                <Link to="/enquiries" className="ui-btn ui-btn--secondary ui-btn--sm">
                  View all enquiries
                </Link>
              ) : undefined
            }
          />
          <div className="service-breakdown-list">
            {data.breakdownByService.map((svc) => {
              const pct = Math.round((svc.enquiryCount / maxServiceCount) * 100);
              const content = (
                <>
                  <div className="breakdown-top">
                    <span className="breakdown-name">
                      <span>{svc.name}</span>
                      <Badge tone={svc.status === 'ACTIVE' ? 'success' : 'neutral'}>
                        {svc.status === 'ACTIVE'
                          ? 'Active'
                          : svc.status === 'ENQUIRY_ONLY'
                            ? 'Enquiry'
                            : svc.status}
                      </Badge>
                    </span>
                    <span className="breakdown-count">{svc.enquiryCount}</span>
                  </div>
                  <div className="breakdown-bar-track">
                    <div
                      className={`breakdown-bar-fill ${
                        svc.status === 'ACTIVE' ? '' : 'breakdown-bar-fill--secondary'
                      }`}
                      style={{ width: `${svc.enquiryCount > 0 ? Math.max(4, pct) : 0}%` }}
                    />
                  </div>
                </>
              );

              return canViewEnquiries ? (
                <Link
                  key={svc.id}
                  to={`/enquiries?service=${encodeURIComponent(svc.slug)}`}
                  className="breakdown-row"
                >
                  {content}
                </Link>
              ) : (
                <div key={svc.id} className="breakdown-row">
                  {content}
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Recent Activity"
            description="Latest audited admin and public operations."
            actions={
              canViewLogs ? (
                <Link to="/activity-logs" className="ui-btn ui-btn--secondary ui-btn--sm">
                  Audit log
                </Link>
              ) : undefined
            }
          />
          {data.recentActivity.length === 0 ? (
            <EmptyState
              icon={<IconActivity size={20} />}
              title="No recent activity"
              description="Administrative actions and submissions will appear here chronologically."
            />
          ) : (
            <ul className="activity-feed">
              {data.recentActivity.map((item) => (
                <li key={item.id} className="activity-feed-item">
                  <div className="activity-feed-top">
                    <strong>{item.actorName}</strong>
                    <Badge tone="neutral">{formatActionLabel(item.action)}</Badge>
                    <code>{item.module}</code>
                  </div>
                  <div className="activity-feed-meta tabular-nums">
                    {item.entityType} · {new Date(item.createdAt).toLocaleString()}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
