import { Link } from 'react-router-dom';
import type { AdminModuleNavItem } from '../config/navigation';
import { Badge, Card, IconArrowLeft } from '../components/ui';

interface ModulePlaceholderPageProps {
  module: AdminModuleNavItem;
}

export function ModulePlaceholderPage({ module }: ModulePlaceholderPageProps) {
  return (
    <div className="page-stack">
      <Card padding="lg">
        <div style={{ maxWidth: 600, display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <div className="chip-row">
            <Badge tone="gold">{module.group}</Badge>
            <Badge tone="neutral">Placeholder</Badge>
          </div>
          <h1 className="ui-page-title">{module.label}</h1>
          <p className="ui-page-desc">{module.shortDescription}</p>
          <div className="ui-subpanel">
            <strong>Status:</strong> {module.step2ApiStatus}. Protected by permission{' '}
            <code>{module.requiredPermission}</code>.
          </div>
          <div>
            <Link to="/" className="ui-btn ui-btn--secondary ui-btn--md">
              <IconArrowLeft size={15} />
              <span>Return to Dashboard</span>
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
