import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { IconChevronRight } from './Icons';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export interface PageHeaderProps {
  title: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  meta?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({ title, description, breadcrumbs, meta, actions }: PageHeaderProps) {
  return (
    <div className="ui-page-header">
      <div className="ui-page-header-main">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav className="ui-breadcrumbs" aria-label="Breadcrumb">
            {breadcrumbs.map((crumb, idx) => (
              <span key={`${crumb.label}-${idx}`} className="ui-breadcrumb-item">
                {idx > 0 && <IconChevronRight size={13} className="ui-breadcrumb-sep" />}
                {crumb.to ? (
                  <Link to={crumb.to} className="ui-breadcrumb-link">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="ui-breadcrumb-current" aria-current="page">
                    {crumb.label}
                  </span>
                )}
              </span>
            ))}
          </nav>
        )}
        <div className="ui-page-title-row">
          <h1 className="ui-page-title">{title}</h1>
          {meta && <div className="ui-page-meta">{meta}</div>}
        </div>
        {description && <p className="ui-page-desc">{description}</p>}
      </div>
      {actions && <div className="ui-page-actions">{actions}</div>}
    </div>
  );
}
