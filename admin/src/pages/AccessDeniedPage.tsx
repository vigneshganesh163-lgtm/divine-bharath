import { Link } from 'react-router-dom';
import { Badge, Card, IconArrowLeft } from '../components/ui';

interface AccessDeniedPageProps {
  requiredPermission?: string;
}

export function AccessDeniedPage({ requiredPermission }: AccessDeniedPageProps) {
  return (
    <div className="page-stack">
      <Card padding="lg">
        <div style={{ maxWidth: 560, display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div>
            <Badge tone="warning" dot>
              403 · Access Restricted
            </Badge>
          </div>
          <h1 className="ui-page-title">Insufficient permissions</h1>
          <p className="ui-page-desc">
            Your administrator account does not currently hold the required permission to view this
            section.
          </p>
          {requiredPermission && (
            <div className="ui-subpanel">
              Required permission: <code>{requiredPermission}</code>. Contact a Super Admin to
              update your role permissions if you need access.
            </div>
          )}
          <div>
            <Link to="/" className="ui-btn ui-btn--secondary ui-btn--md">
              <IconArrowLeft size={16} />
              <span>Return to Dashboard</span>
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
