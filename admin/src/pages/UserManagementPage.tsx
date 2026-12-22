import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  createAdminUser,
  fetchAdminRoles,
  fetchAdminUsers,
  updateAdminUser,
  type AdminRoleDetail,
  type AdminUserListItem
} from '../api/adminModules';
import { ApiClientError } from '../api/client';
import { useAdminAuth } from '../auth/AdminAuthContext';
import { ErrorState } from '../components/ErrorState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  IconPlus,
  IconUserCog,
  Modal,
  PageHeader,
  SearchInput,
  TableSkeleton
} from '../components/ui';

export function UserManagementPage() {
  const { accessToken, admin: currentAdmin, hasPermission } = useAdminAuth();
  const canCreate = hasPermission('user_management:create');
  const canEdit = hasPermission('user_management:edit') || hasPermission('user_management:manage');
  const canReadRoles = hasPermission('roles_permissions:view');

  const [users, setUsers] = useState<AdminUserListItem[]>([]);
  const [roles, setRoles] = useState<AdminRoleDetail[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRoleSlugs, setNewRoleSlugs] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  // Edit modal
  const [editing, setEditing] = useState<AdminUserListItem | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRoleSlugs, setEditRoleSlugs] = useState<string[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);

  // Activate / Deactivate confirmation
  const [toggleTarget, setToggleTarget] = useState<AdminUserListItem | null>(null);
  const [toggling, setToggling] = useState(false);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) return;
      setLoading(true);
      setError(null);
      try {
        const [usersRes, rolesRes] = await Promise.all([
          fetchAdminUsers(
            accessToken,
            {
              search: search.trim() || undefined,
              isActive: statusFilter || undefined,
              roleSlug: roleFilter || undefined
            },
            signal
          ),
          canReadRoles ? fetchAdminRoles(accessToken, signal) : Promise.resolve([])
        ]);
        setUsers(usersRes.data);
        setTotal(usersRes.meta.total);
        if (rolesRes.length > 0) {
          setRoles(rolesRes.filter((r) => r.isActive));
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load admin users');
      } finally {
        setLoading(false);
      }
    },
    [accessToken, search, statusFilter, roleFilter, canReadRoles]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const toggleSlug = (list: string[], slug: string): string[] =>
    list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug];

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setCreateError(null);
    if (newRoleSlugs.length === 0) {
      setCreateError('Select at least one role for the new administrator.');
      return;
    }

    setCreating(true);
    try {
      const res = await createAdminUser(accessToken, {
        email: newEmail.trim(),
        fullName: newName.trim(),
        phoneE164: newPhone.trim() || undefined,
        password: newPassword,
        roleSlugs: newRoleSlugs
      });
      setCreateOpen(false);
      setNewEmail('');
      setNewName('');
      setNewPhone('');
      setNewPassword('');
      setNewRoleSlugs([]);
      setFeedback({
        type: 'success',
        text: `Admin user ${res.email} created directly. ${res.invitationNote}`
      });
      await loadData();
    } catch (err) {
      setCreateError(
        err instanceof ApiClientError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to create admin user'
      );
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (user: AdminUserListItem) => {
    setEditing(user);
    setEditName(user.fullName);
    setEditPhone(user.phoneE164 ?? '');
    setEditRoleSlugs(user.roles.map((r) => r.slug));
    setEditError(null);
    setFeedback(null);
  };

  const handleEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !editing) return;
    setEditError(null);
    if (editRoleSlugs.length === 0) {
      setEditError('At least one role must remain assigned.');
      return;
    }
    setSavingEdit(true);
    try {
      await updateAdminUser(accessToken, editing.id, {
        fullName: editName.trim(),
        phoneE164: editPhone.trim() || null,
        roleSlugs: editRoleSlugs
      });
      setEditing(null);
      setFeedback({ type: 'success', text: `Updated admin user ${editing.email}.` });
      await loadData();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to update admin user');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmToggleActive = async () => {
    if (!accessToken || !toggleTarget) return;
    setToggling(true);
    setFeedback(null);
    const nextActive = !toggleTarget.isActive;
    try {
      const res = await updateAdminUser(accessToken, toggleTarget.id, { isActive: nextActive });
      const sessionsNote =
        !nextActive && res.revokedSessionsCount
          ? ` (${res.revokedSessionsCount} active session(s) revoked)`
          : '';
      setFeedback({
        type: 'success',
        text: `${toggleTarget.fullName} has been ${nextActive ? 'activated' : 'deactivated'}${sessionsNote}.`
      });
      setToggleTarget(null);
      await loadData();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update account status'
      });
      setToggleTarget(null);
    } finally {
      setToggling(false);
    }
  };

  return (
    <div className="page-stack">
      <PageHeader
        title="User Management"
        description="Manage administrator accounts, role assignments, and active sessions. Deactivating an account immediately revokes its refresh tokens."
        actions={
          canCreate ? (
            <Button
              variant="primary"
              onClick={() => {
                setCreateError(null);
                setFeedback(null);
                setCreateOpen(true);
              }}
            >
              <IconPlus size={16} />
              <span>Create admin</span>
            </Button>
          ) : undefined
        }
      />

      {feedback && (
        <Alert tone={feedback.type} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      )}

      <Card>
        <div className="ui-filter-bar">
          <SearchInput
            placeholder="Search by name, email, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search admin users"
          />
          <select
            className="ui-select ui-filter-control"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by account status"
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
          {roles.length > 0 && (
            <select
              className="ui-select ui-filter-control"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter by role"
            >
              <option value="">All roles</option>
              {roles.map((r) => (
                <option key={r.id} value={r.slug}>
                  {r.name}
                </option>
              ))}
            </select>
          )}
          <span className="ui-filter-meta tabular-nums">{total} account(s)</span>
        </div>

        {loading && <TableSkeleton rows={5} cols={6} />}
        {!loading && error && (
          <ErrorState
            title="Could not load admin users"
            message={error}
            onRetry={() => void loadData()}
          />
        )}

        {!loading && !error && users.length === 0 && (
          <EmptyState
            icon={<IconUserCog size={22} />}
            title="No administrator accounts found"
            description="Adjust your search or status filter to view accounts."
          />
        )}

        {!loading && !error && users.length > 0 && (
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Administrator</th>
                  <th>Roles</th>
                  <th>Status</th>
                  <th>Last Login</th>
                  <th>Created</th>
                  {canEdit && <th className="col-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = currentAdmin?.id === u.id;
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="chip-row">
                          <span className="ui-cell-primary">{u.fullName}</span>
                          {isSelf && <Badge tone="gold">You</Badge>}
                        </div>
                        <div className="ui-cell-sub">{u.email}</div>
                        {u.phoneE164 && <div className="ui-cell-sub tabular-nums">{u.phoneE164}</div>}
                      </td>
                      <td>
                        <div className="chip-row">
                          {u.roles.map((r) => (
                            <Badge key={r.id} tone={r.slug === 'super_admin' ? 'gold' : 'neutral'}>
                              {r.name}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td>
                        <Badge tone={u.isActive ? 'success' : 'danger'} dot>
                          {u.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                        <div className="ui-cell-sub tabular-nums">
                          {u.activeSessionCount} active session{u.activeSessionCount === 1 ? '' : 's'}
                        </div>
                      </td>
                      <td className="ui-cell-sub tabular-nums">
                        {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never signed in'}
                      </td>
                      <td className="ui-cell-sub tabular-nums">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                      {canEdit && (
                        <td className="col-right">
                          <div className="ui-cell-actions">
                            <Button variant="secondary" size="sm" onClick={() => openEditModal(u)}>
                              Edit
                            </Button>
                            <Button
                              variant={u.isActive ? 'tertiary' : 'secondary'}
                              size="sm"
                              disabled={isSelf && u.isActive}
                              title={isSelf && u.isActive ? 'Cannot deactivate your own account' : undefined}
                              onClick={() => setToggleTarget(u)}
                            >
                              {u.isActive ? 'Deactivate' : 'Activate'}
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create Admin User Modal */}
      <Modal
        open={createOpen}
        title="Create administrator account"
        subtitle="Direct account creation. Share the initial password securely out-of-band (email invitations are not yet integrated)."
        size="md"
        busy={creating}
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="secondary" disabled={creating} onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="create-admin-form" variant="primary" loading={creating}>
              {creating ? 'Creating...' : 'Create account'}
            </Button>
          </>
        }
      >
        {createError && (
          <Alert tone="error" onDismiss={() => setCreateError(null)}>
            {createError}
          </Alert>
        )}
        <form
          id="create-admin-form"
          className="ui-form-stack"
          style={{ marginTop: createError ? '1rem' : 0 }}
          onSubmit={(e) => void handleCreateSubmit(e)}
        >
          <div className="ui-form-grid-2">
            <Field label="Full name" htmlFor="new-admin-name" required>
              <input
                id="new-admin-name"
                type="text"
                className="ui-input"
                required
                minLength={2}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </Field>
            <Field label="Email address" htmlFor="new-admin-email" required>
              <input
                id="new-admin-email"
                type="email"
                className="ui-input"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
            </Field>
          </div>
          <div className="ui-form-grid-2">
            <Field label="Phone (E.164)" htmlFor="new-admin-phone" helperText="Optional">
              <input
                id="new-admin-phone"
                type="tel"
                className="ui-input"
                placeholder="+919876543210"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
              />
            </Field>
            <Field
              label="Initial password"
              htmlFor="new-admin-pass"
              required
              helperText="Min 12 chars with upper, lower, digit & symbol"
            >
              <input
                id="new-admin-pass"
                type="password"
                className="ui-input"
                required
                minLength={12}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </Field>
          </div>
          <div className="ui-field">
            <span className="ui-field-label">
              Assign roles <span className="ui-field-req">*</span>
            </span>
            {roles.length === 0 ? (
              <p className="ui-field-helper">
                Requires <code>roles_permissions:view</code> to list available roles.
              </p>
            ) : (
              <div className="checkbox-card-grid">
                {roles.map((r) => {
                  const checked = newRoleSlugs.includes(r.slug);
                  return (
                    <label key={r.id} className={`checkbox-card ${checked ? 'is-selected' : ''}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setNewRoleSlugs((prev) => toggleSlug(prev, r.slug))}
                      />
                      <span className="checkbox-card-text">
                        <strong>{r.name}</strong>
                        <small>{r.permissions.length} permissions</small>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* Edit Admin User Modal */}
      <Modal
        open={Boolean(editing)}
        title="Edit administrator"
        subtitle={editing?.email}
        size="md"
        busy={savingEdit}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" disabled={savingEdit} onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="edit-admin-form" variant="primary" loading={savingEdit}>
              {savingEdit ? 'Saving...' : 'Save changes'}
            </Button>
          </>
        }
      >
        {editError && (
          <Alert tone="error" onDismiss={() => setEditError(null)}>
            {editError}
          </Alert>
        )}
        {editing && (
          <form
            id="edit-admin-form"
            className="ui-form-stack"
            style={{ marginTop: editError ? '1rem' : 0 }}
            onSubmit={(e) => void handleEditSubmit(e)}
          >
            <div className="ui-form-grid-2">
              <Field label="Full name" htmlFor="edit-admin-name" required>
                <input
                  id="edit-admin-name"
                  type="text"
                  className="ui-input"
                  required
                  minLength={2}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
              </Field>
              <Field label="Phone (E.164)" htmlFor="edit-admin-phone">
                <input
                  id="edit-admin-phone"
                  type="tel"
                  className="ui-input"
                  placeholder="+919876543210"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                />
              </Field>
            </div>
            {roles.length > 0 && (
              <div className="ui-field">
                <span className="ui-field-label">
                  Assigned roles <span className="ui-field-req">*</span>
                </span>
                <div className="checkbox-card-grid">
                  {roles.map((r) => {
                    const checked = editRoleSlugs.includes(r.slug);
                    return (
                      <label key={r.id} className={`checkbox-card ${checked ? 'is-selected' : ''}`}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => setEditRoleSlugs((prev) => toggleSlug(prev, r.slug))}
                        />
                        <span className="checkbox-card-text">
                          <strong>{r.name}</strong>
                          <small>{r.slug}</small>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate administrator?' : 'Activate administrator?'}
        message={
          toggleTarget?.isActive
            ? `Deactivating ${toggleTarget.fullName} (${toggleTarget.email}) immediately revokes all active sessions and blocks sign-in. The last active Super Admin cannot be deactivated.`
            : `Re-activate ${toggleTarget?.fullName} (${toggleTarget?.email}) so they can sign in again?`
        }
        confirmLabel={toggleTarget?.isActive ? 'Deactivate & revoke sessions' : 'Activate account'}
        variant={toggleTarget?.isActive ? 'destructive' : 'primary'}
        busy={toggling}
        onConfirm={() => void handleConfirmToggleActive()}
        onCancel={() => setToggleTarget(null)}
      />
    </div>
  );
}
