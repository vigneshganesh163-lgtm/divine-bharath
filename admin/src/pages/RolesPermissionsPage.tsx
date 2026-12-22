import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  createAdminRole,
  deleteAdminRole,
  fetchAdminPermissions,
  fetchAdminRoles,
  updateAdminRole,
  type AdminRoleDetail,
  type PermissionDefinition
} from '../api/adminModules';
import { useAdminAuth } from '../auth/AdminAuthContext';
import { ErrorState } from '../components/ErrorState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardGridSkeleton,
  Field,
  IconPlus,
  Modal,
  PageHeader,
  SearchInput
} from '../components/ui';

function formatModuleLabel(mod: string): string {
  return mod
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function RolesPermissionsPage() {
  const { accessToken, hasPermission } = useAdminAuth();
  const canCreate = hasPermission('roles_permissions:create');
  const canEdit = hasPermission('roles_permissions:edit');
  const canDelete = hasPermission('roles_permissions:delete');

  const [roles, setRoles] = useState<AdminRoleDetail[]>([]);
  const [groupedPermissions, setGroupedPermissions] = useState<
    Record<string, PermissionDefinition[]>
  >({});
  const [totalPermissions, setTotalPermissions] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Create / Edit modal state
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState<AdminRoleDetail | null>(null);
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<Set<string>>(new Set());
  const [permSearch, setPermSearch] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<AdminRoleDetail | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) return;
      setLoading(true);
      setError(null);
      try {
        const [rolesData, permData] = await Promise.all([
          fetchAdminRoles(accessToken, signal),
          fetchAdminPermissions(accessToken, signal)
        ]);
        setRoles(rolesData);
        setGroupedPermissions(permData.groupedByModule);
        setTotalPermissions(permData.data.length);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load roles and permissions');
      } finally {
        setLoading(false);
      }
    },
    [accessToken]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const openCreate = () => {
    setSelectedRole(null);
    setSlug('');
    setName('');
    setDescription('');
    setSelectedPerms(new Set(['dashboard:view']));
    setPermSearch('');
    setModalError(null);
    setFeedback(null);
    setModalMode('create');
  };

  const openEdit = (role: AdminRoleDetail) => {
    setSelectedRole(role);
    setSlug(role.slug);
    setName(role.name);
    setDescription(role.description ?? '');
    setSelectedPerms(new Set(role.permissions));
    setPermSearch('');
    setModalError(null);
    setFeedback(null);
    setModalMode('edit');
  };

  const togglePermission = (code: string) => {
    setSelectedPerms((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const toggleModuleAll = (perms: PermissionDefinition[]) => {
    setSelectedPerms((prev) => {
      const next = new Set(prev);
      const allSelected = perms.every((p) => next.has(p.code));
      for (const p of perms) {
        if (allSelected) next.delete(p.code);
        else next.add(p.code);
      }
      return next;
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !modalMode) return;
    setSaving(true);
    setModalError(null);

    try {
      if (modalMode === 'create') {
        await createAdminRole(accessToken, {
          slug: slug.trim().toLowerCase(),
          name: name.trim(),
          description: description.trim() || undefined,
          permissionCodes: Array.from(selectedPerms)
        });
        setFeedback({ type: 'success', text: `Created custom role "${name.trim()}".` });
      } else if (selectedRole) {
        const payload = selectedRole.isSystemRole
          ? { description: description.trim() || null }
          : {
              name: name.trim(),
              description: description.trim() || null,
              permissionCodes: Array.from(selectedPerms)
            };
        await updateAdminRole(accessToken, selectedRole.id, payload);
        setFeedback({ type: 'success', text: `Updated role "${selectedRole.name}".` });
      }
      setModalMode(null);
      await loadData();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save role changes');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!accessToken || !deleteTarget) return;
    setDeleting(true);
    setFeedback(null);
    try {
      await deleteAdminRole(accessToken, deleteTarget.id);
      setFeedback({ type: 'success', text: `Deleted custom role "${deleteTarget.name}".` });
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete role'
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const query = permSearch.trim().toLowerCase();
  const filteredModules = Object.entries(groupedPermissions)
    .map(([modName, perms]) => {
      if (!query) return [modName, perms] as const;
      const matches = perms.filter(
        (p) =>
          p.code.toLowerCase().includes(query) ||
          (p.description ?? '').toLowerCase().includes(query) ||
          formatModuleLabel(modName).toLowerCase().includes(query)
      );
      return [modName, matches] as const;
    })
    .filter(([, perms]) => perms.length > 0);

  return (
    <div className="page-stack">
      <PageHeader
        title="Roles & Permissions"
        description="Dynamic database-backed RBAC enforced server-side on every endpoint. The Super Admin system role is permanently protected."
        meta={<Badge tone="neutral">{totalPermissions} permissions</Badge>}
        actions={
          canCreate ? (
            <Button variant="primary" onClick={openCreate}>
              <IconPlus size={16} />
              <span>Create custom role</span>
            </Button>
          ) : undefined
        }
      />

      {feedback && (
        <Alert tone={feedback.type} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      )}

      {loading && roles.length === 0 ? (
        <CardGridSkeleton count={4} />
      ) : error ? (
        <ErrorState
          title="Could not load roles"
          message={error}
          onRetry={() => void loadData()}
        />
      ) : (
        <div className="roles-grid">
          {roles.map((role) => (
            <Card key={role.id} className="ui-form-stack">
              <div className="ui-card-header" style={{ marginBottom: 0 }}>
                <div className="ui-card-header-copy">
                  <div className="chip-row">
                    <h2 className="ui-card-title">{role.name}</h2>
                    {role.isSystemRole && <Badge tone="gold">Protected System</Badge>}
                    {!role.isActive && <Badge tone="danger">Inactive</Badge>}
                  </div>
                  <div className="ui-cell-sub">
                    <code>{role.slug}</code> · {role.permissions.length} permission(s)
                  </div>
                </div>
                <div className="ui-cell-actions">
                  {canEdit && (
                    <Button variant="secondary" size="sm" onClick={() => openEdit(role)}>
                      {role.isSystemRole ? 'Inspect' : 'Edit'}
                    </Button>
                  )}
                  {canDelete && !role.isSystemRole && (
                    <Button
                      variant="tertiary"
                      size="sm"
                      disabled={role.userCount > 0}
                      title={role.userCount > 0 ? 'Reassign users before deleting' : undefined}
                      onClick={() => setDeleteTarget(role)}
                    >
                      Delete
                    </Button>
                  )}
                </div>
              </div>

              {role.description && <p className="ui-card-desc">{role.description}</p>}

              <div className="ui-subpanel">
                <div className="ui-subpanel-title" style={{ marginBottom: '0.45rem' }}>
                  Assigned Administrators ({role.userCount})
                </div>
                {role.users.length === 0 ? (
                  <p className="ui-card-desc">No administrators assigned to this role.</p>
                ) : (
                  <div className="chip-row">
                    {role.users.map((u) => (
                      <Badge key={u.id} tone={u.isActive ? 'neutral' : 'danger'}>
                        {u.fullName}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="ui-field-label" style={{ marginBottom: '0.4rem' }}>
                  Granted Permissions
                </div>
                <div className="chip-row">
                  {role.permissions.length === 0 ? (
                    <span className="ui-cell-sub">No permissions granted</span>
                  ) : (
                    role.permissions.slice(0, 10).map((code) => <code key={code}>{code}</code>)
                  )}
                  {role.permissions.length > 10 && (
                    <Badge tone="neutral">+{role.permissions.length - 10} more</Badge>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(modalMode)}
        title={
          modalMode === 'create'
            ? 'Create custom role'
            : `Configure role: ${selectedRole?.name ?? ''}`
        }
        subtitle={
          selectedRole?.isSystemRole
            ? 'Protected system role — name, active status, and full permissions cannot be restricted.'
            : `${selectedPerms.size} of ${totalPermissions} permissions selected.`
        }
        size="lg"
        busy={saving}
        onClose={() => setModalMode(null)}
        footer={
          <>
            <Button variant="secondary" disabled={saving} onClick={() => setModalMode(null)}>
              Cancel
            </Button>
            <Button type="submit" form="role-editor-form" variant="primary" loading={saving}>
              {saving ? 'Saving...' : modalMode === 'create' ? 'Create role' : 'Save role'}
            </Button>
          </>
        }
      >
        {modalError && (
          <Alert tone="error" onDismiss={() => setModalError(null)}>
            {modalError}
          </Alert>
        )}

        <form
          id="role-editor-form"
          className="ui-form-stack"
          style={{ marginTop: modalError ? '1rem' : 0 }}
          onSubmit={(e) => void handleSave(e)}
        >
          <div className="ui-form-grid-2">
            <Field label="Role name" htmlFor="role-name" required>
              <input
                id="role-name"
                type="text"
                className="ui-input"
                required
                minLength={2}
                disabled={Boolean(selectedRole?.isSystemRole)}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Enquiry Coordinator"
              />
            </Field>
            <Field label="Role slug" htmlFor="role-slug" required>
              <input
                id="role-slug"
                type="text"
                className="ui-input"
                required
                minLength={2}
                disabled={modalMode === 'edit'}
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                placeholder="e.g. enquiry_coordinator"
              />
            </Field>
          </div>

          <Field label="Description" htmlFor="role-desc">
            <input
              id="role-desc"
              type="text"
              className="ui-input"
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Operational responsibility for this role"
            />
          </Field>

          <div className="ui-field">
            <div className="perm-group-header">
              <span className="ui-field-label">
                Module Permissions ({selectedPerms.size} / {totalPermissions} selected)
              </span>
            </div>
            <SearchInput
              placeholder="Filter permissions by module, code, or description..."
              value={permSearch}
              onChange={(e) => setPermSearch(e.target.value)}
              aria-label="Filter permissions"
            />
            <div className="perm-groups-scroll" style={{ marginTop: '0.5rem' }}>
              {filteredModules.map(([modName, perms]) => {
                const allChecked = perms.every((p) => selectedPerms.has(p.code));
                const checkedCount = perms.filter((p) => selectedPerms.has(p.code)).length;
                return (
                  <div key={modName} className="perm-group-box">
                    <div className="perm-group-header">
                      <span className="perm-group-title">
                        {formatModuleLabel(modName)}{' '}
                        <Badge tone={checkedCount > 0 ? 'brand' : 'neutral'}>
                          {checkedCount}/{perms.length}
                        </Badge>
                      </span>
                      {!selectedRole?.isSystemRole && (
                        <Button
                          variant="tertiary"
                          size="sm"
                          onClick={() => toggleModuleAll(perms)}
                        >
                          {allChecked ? 'Clear module' : 'Select all'}
                        </Button>
                      )}
                    </div>
                    <div className="perm-items-grid">
                      {perms.map((p) => {
                        const checked = selectedPerms.has(p.code);
                        return (
                          <label
                            key={p.code}
                            className={`checkbox-card ${checked ? 'is-selected' : ''}`}
                          >
                            <input
                              type="checkbox"
                              disabled={Boolean(selectedRole?.isSystemRole)}
                              checked={checked}
                              onChange={() => togglePermission(p.code)}
                            />
                            <span className="checkbox-card-text">
                              <code>{p.code}</code>
                              {p.description && <small>{p.description}</small>}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete custom role?"
        message={`Permanently delete custom role "${deleteTarget?.name}" (${deleteTarget?.slug})? This action is recorded in Activity Logs.`}
        confirmLabel="Delete role"
        variant="destructive"
        busy={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
