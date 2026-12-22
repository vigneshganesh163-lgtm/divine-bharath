import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ADMIN_MODULES, NAV_GROUPS } from '../config/navigation';
import { useAdminAuth } from '../auth/AdminAuthContext';
import {
  DropdownMenu,
  IconChevronDown,
  IconChevronRight,
  IconLogOut,
  IconMenu,
  IconPanelCollapse,
  IconPanelExpand,
  IconSettings,
  IconX,
  ModuleIcon
} from './ui';

const SIDEBAR_COLLAPSE_KEY = 'db_admin_sidebar_collapsed';

function getInitials(fullName?: string): string {
  if (!fullName) return 'AD';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

export function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [loggingOut, setLoggingOut] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const { admin, hasPermission, logout } = useAdminAuth();

  const visibleModules = ADMIN_MODULES.filter((mod) => hasPermission(mod.requiredPermission));
  const activeModule =
    ADMIN_MODULES.find((mod) =>
      mod.path === '/'
        ? location.pathname === '/'
        : location.pathname === mod.path || location.pathname.startsWith(`${mod.path}/`)
    ) ?? ADMIN_MODULES[0];

  const isDetailSubroute =
    activeModule && activeModule.path !== '/' && location.pathname !== activeModule.path;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSE_KEY, String(next));
      } catch {}
      return next;
    });
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const primaryRoleLabel = admin?.roles.map((r) => r.name).join(', ') || 'Administrator';

  return (
    <div className="admin-shell">
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        id="admin-sidebar"
        className={`admin-sidebar ${mobileOpen ? 'is-open' : ''} ${collapsed ? 'is-collapsed' : ''}`}
        aria-label="Admin Portal Navigation"
      >
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden="true">
            DB
          </div>
          {!collapsed && (
            <div className="brand-copy">
              <span className="brand-name">DIVINE BHARAT</span>
              <span className="brand-sub">Admin Console</span>
            </div>
          )}
          <button
            type="button"
            className="sidebar-close-btn"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
          >
            <IconX size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_GROUPS.map((group) => {
            const items = visibleModules.filter((mod) => mod.group === group);
            if (items.length === 0) return null;

            return (
              <div key={group} className="nav-group">
                <div className="nav-group-label">{group}</div>
                <ul className="nav-list">
                  {items.map((item) => (
                    <li key={item.id} className="nav-item">
                      <NavLink
                        to={item.path}
                        end={item.path === '/'}
                        className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                        aria-label={collapsed ? item.label : undefined}
                      >
                        <span className="nav-link-icon">
                          <ModuleIcon name={item.id} size={18} />
                        </span>
                        <span className="nav-link-label">{item.label}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          {!collapsed && (
            <span className="sidebar-role-badge" title={primaryRoleLabel}>
              {primaryRoleLabel}
            </span>
          )}
          <button
            type="button"
            className="sidebar-collapse-btn"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={toggleCollapsed}
          >
            {collapsed ? <IconPanelExpand size={16} /> : <IconPanelCollapse size={16} />}
          </button>
        </div>
      </aside>

      <div className="admin-main-column">
        <header className="admin-header">
          <div className="header-left">
            <button
              type="button"
              className="menu-toggle-btn"
              aria-label="Open navigation menu"
              aria-controls="admin-sidebar"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((open) => !open)}
            >
              <IconMenu size={18} />
            </button>

            <div className="header-context" aria-label="Current location">
              <span className="header-section-label">{activeModule?.group ?? 'Overview'}</span>
              <IconChevronRight size={14} className="header-sep" />
              {isDetailSubroute && activeModule ? (
                <>
                  <Link to={activeModule.path} className="ui-breadcrumb-link">
                    {activeModule.label}
                  </Link>
                  <IconChevronRight size={14} className="header-sep" />
                  <span className="header-page-label">Detail</span>
                </>
              ) : (
                <span className="header-page-label">{activeModule?.label ?? 'Admin Portal'}</span>
              )}
            </div>
          </div>

          <div className="header-right">
            {admin && (
              <DropdownMenu
                ariaLabel="Administrator account menu"
                trigger={() => (
                  <span className="header-account-btn">
                    <span className="header-avatar" aria-hidden="true">
                      {getInitials(admin.fullName)}
                    </span>
                    <span className="header-account-name">{admin.fullName}</span>
                    <IconChevronDown size={14} />
                  </span>
                )}
              >
                {(close) => (
                  <>
                    <div className="ui-dropdown-header">
                      <div className="ui-dropdown-name">{admin.fullName}</div>
                      <div className="ui-dropdown-email">{admin.email}</div>
                    </div>
                    {hasPermission('settings:view') && (
                      <Link
                        to="/settings"
                        className="ui-dropdown-item"
                        role="menuitem"
                        onClick={close}
                      >
                        <IconSettings size={15} />
                        <span>Platform Settings</span>
                      </Link>
                    )}
                    <button
                      type="button"
                      className="ui-dropdown-item ui-dropdown-item--danger"
                      role="menuitem"
                      disabled={loggingOut}
                      onClick={() => {
                        close();
                        void handleLogout();
                      }}
                    >
                      <IconLogOut size={15} />
                      <span>{loggingOut ? 'Signing out...' : 'Sign out'}</span>
                    </button>
                  </>
                )}
              </DropdownMenu>
            )}
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
