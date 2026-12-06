import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form';
import type { GlobalIdentityRecord } from '@/data/superAdminFallback';
import { fmtDateTime } from '@/lib/utils';
import { useSuperAdminStore } from '@/store/superAdmin';
import { toast } from '@/store/toast';

function PageTop({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

function TableCard({
  title,
  tableName,
  children,
}: {
  title: string;
  tableName: string;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="px-5 pt-4 pb-2">
        <div className="text-sm font-semibold text-slate-900">{title}</div>
        <div className="text-xs text-slate-400">{tableName}</div>
      </div>
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

export function IdentitiesView() {
  const identities = useSuperAdminStore((s) => s.identities);
  const toggleIdentityStatus = useSuperAdminStore((s) => s.toggleIdentityStatus);

  const [lookupOpen, setLookupOpen] = useState(false);
  const [exactEmail, setExactEmail] = useState('');
  const [activeFilterEmail, setActiveFilterEmail] = useState<string | null>(null);
  const [selected, setSelected] = useState<GlobalIdentityRecord | null>(null);

  const visibleIdentities = activeFilterEmail
    ? identities.filter((i) => i.exactEmail.toLowerCase() === activeFilterEmail.toLowerCase())
    : identities;

  const currentSelected = selected
    ? identities.find((i) => i.id === selected.id) ?? selected
    : null;

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveFilterEmail(exactEmail.trim() || null);
    setLookupOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageTop
        title="Global identities"
        subtitle="Find by exact email only: lookup uses a keyed HMAC, so partial search is not possible"
        actions={
          <>
            {activeFilterEmail && (
              <Button variant="ghost" size="sm" onClick={() => setActiveFilterEmail(null)}>
                Clear filter
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setExactEmail(activeFilterEmail ?? '');
                setLookupOpen(true);
              }}
            >
              Find by exact email
            </Button>
          </>
        }
      />
      <TableCard title="Results" tableName="identities">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Name</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Colleges</th>
              <th className="px-4 py-2.5">Last sign-in</th>
              <th className="px-5 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleIdentities.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500">
                  No identity matched that exact HMAC email lookup.
                </td>
              </tr>
            ) : (
              visibleIdentities.map((ident) => (
                <tr key={ident.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 text-slate-900">{ident.name}</td>
                  <td className="px-4 py-3 text-slate-700">{ident.status}</td>
                  <td className="px-4 py-3 text-slate-700">{ident.colleges}</td>
                  <td className="px-4 py-3 text-slate-700">{ident.lastSignIn}</td>
                  <td className="px-5 py-3 text-right">
                    <Button variant="secondary" size="xs" onClick={() => setSelected(ident)}>
                      Open
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </TableCard>

      <Modal open={lookupOpen} onOpenChange={setLookupOpen} title="Find by exact email">
        <form onSubmit={handleLookup} className="space-y-4">
          <Field label="Exact email address" required>
            <Input
              type="email"
              value={exactEmail}
              onChange={(e) => setExactEmail(e.target.value)}
              placeholder="e.g. asha@northfield.example"
              required
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setLookupOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Lookup HMAC</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(currentSelected)}
        onOpenChange={(open) => !open && setSelected(null)}
        title={currentSelected?.name ?? 'Identity'}
        description={currentSelected ? `Keyed HMAC: ${currentSelected.emailHmacHint}` : undefined}
      >
        {currentSelected && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div>
                <div className="text-slate-500">Status</div>
                <div className="mt-1 font-medium text-slate-900">{currentSelected.status}</div>
              </div>
              <div>
                <div className="text-slate-500">Colleges linked</div>
                <div className="mt-1 font-medium text-slate-900">{currentSelected.colleges}</div>
              </div>
              <div>
                <div className="text-slate-500">Last sign-in</div>
                <div className="mt-1 font-medium text-slate-900">{currentSelected.lastSignIn}</div>
              </div>
            </div>
            <div className="flex justify-between pt-2">
              <Button
                size="sm"
                variant={currentSelected.status === 'active' ? 'dangerOutline' : 'secondary'}
                onClick={() => {
                  toggleIdentityStatus(currentSelected.id);
                  toast.info(`Updated status for ${currentSelected.name}`);
                }}
              >
                {currentSelected.status === 'active' ? 'Suspend identity' : 'Reactivate identity'}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function PlatformTeamView() {
  const team = useSuperAdminStore((s) => s.platformTeam);
  const invitePlatformMember = useSuperAdminStore((s) => s.invitePlatformMember);

  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Infra Admin');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    invitePlatformMember({ name, email, role });
    toast.success(`Invited ${name.trim()}`);
    setOpen(false);
    setName('');
    setEmail('');
  };

  return (
    <div className="space-y-5">
      <PageTop
        title="Platform team"
        subtitle="Super Admin operators with access to the control plane"
        actions={
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
            Invite operator
          </Button>
        }
      />
      <TableCard title="Operators" tableName="platform_operators">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Name</th>
              <th className="px-4 py-2.5">Email</th>
              <th className="px-4 py-2.5">Role</th>
              <th className="px-4 py-2.5">MFA</th>
              <th className="px-5 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {team.map((m) => (
              <tr key={m.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 text-slate-900">{m.name}</td>
                <td className="px-4 py-3 text-slate-700">{m.email}</td>
                <td className="px-4 py-3 text-slate-700">{m.role}</td>
                <td className="px-4 py-3 text-slate-700">{m.mfaEnabled ? 'enabled' : 'pending'}</td>
                <td className="px-5 py-3 text-slate-700">{m.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>

      <Modal open={open} onOpenChange={setOpen} title="Invite platform operator">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Full name" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <Field label="Email" required>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="Role">
            <Select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="Platform Owner">Platform Owner</option>
              <option value="Infra Admin">Infra Admin</option>
              <option value="Security Auditor">Security Auditor</option>
            </Select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Send invite</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function RolesPermissionsView() {
  const roles = useSuperAdminStore((s) => s.rolesPermissions);

  return (
    <div className="space-y-5">
      <PageTop
        title="Roles & permissions"
        subtitle="Control-plane RBAC roles and permission scopes"
      />
      <TableCard title="Roles" tableName="platform_roles">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Role</th>
              <th className="px-4 py-2.5">Description</th>
              <th className="px-5 py-2.5">Scopes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {roles.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 font-medium text-slate-900">{r.role}</td>
                <td className="px-4 py-3 text-slate-600">{r.description}</td>
                <td className="px-5 py-3 font-mono text-xs text-slate-600">
                  {r.scopes.join(', ')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

export function SupportAccessView() {
  const grants = useSuperAdminStore((s) => s.supportGrants);
  const tenants = useSuperAdminStore((s) => s.tenants);
  const approveSupportGrant = useSuperAdminStore((s) => s.approveSupportGrant);
  const revokeSupportGrant = useSuperAdminStore((s) => s.revokeSupportGrant);
  const grantSupportAccess = useSuperAdminStore((s) => s.grantSupportAccess);

  const [open, setOpen] = useState(false);
  const [tenantName, setTenantName] = useState('');
  const [requestedBy, setRequestedBy] = useState('ops-oncall@careeros.io');
  const [reason, setReason] = useState('');
  const [scope, setScope] = useState<'read_only' | 'full_admin'>('read_only');

  const handleOpen = () => {
    setTenantName(tenants[0]?.name ?? '');
    setReason('');
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantName || !reason.trim()) return;
    grantSupportAccess({ tenantName, requestedBy, reason, scope });
    toast.success('Time-boxed support access granted');
    setOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageTop
        title="Support access"
        subtitle="Time-boxed break-glass access grants for tenant troubleshooting"
        actions={
          <Button variant="secondary" size="sm" onClick={handleOpen}>
            Grant access
          </Button>
        }
      />
      <TableCard title="Grants" tableName="support_access_grants">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">College</th>
              <th className="px-4 py-2.5">Operator</th>
              <th className="px-4 py-2.5">Scope</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Expires</th>
              <th className="px-5 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {grants.map((g) => (
              <tr key={g.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 text-slate-900">{g.tenantName}</td>
                <td className="px-4 py-3 text-slate-700">{g.requestedBy}</td>
                <td className="px-4 py-3 text-slate-700">{g.scope}</td>
                <td className="px-4 py-3 text-slate-700">{g.status}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{fmtDateTime(g.expiresAt)}</td>
                <td className="px-5 py-3 text-right space-x-3">
                  {g.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => {
                        approveSupportGrant(g.id);
                        toast.success('Support grant approved');
                      }}
                      className="text-xs font-medium text-blue-600 hover:underline"
                    >
                      Approve
                    </button>
                  )}
                  {g.status !== 'revoked' && (
                    <button
                      type="button"
                      onClick={() => {
                        revokeSupportGrant(g.id);
                        toast.info('Support grant revoked');
                      }}
                      className="text-xs font-medium text-red-600 hover:underline"
                    >
                      Revoke
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>

      <Modal open={open} onOpenChange={setOpen} title="Grant support access">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Target college" required>
            <Select value={tenantName} onChange={(e) => setTenantName(e.target.value)}>
              {tenants.map((t) => (
                <option key={t.id} value={t.name}>
                  {t.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Operator email" required>
            <Input value={requestedBy} onChange={(e) => setRequestedBy(e.target.value)} required />
          </Field>
          <Field label="Scope">
            <Select
              value={scope}
              onChange={(e) => setScope(e.target.value as 'read_only' | 'full_admin')}
            >
              <option value="read_only">read_only</option>
              <option value="full_admin">full_admin</option>
            </Select>
          </Field>
          <Field label="Reason" required>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ticket or incident ID"
              required
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Grant 4h access</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function SessionsMfaView() {
  const sessions = useSuperAdminStore((s) => s.sessions);
  const revokeSession = useSuperAdminStore((s) => s.revokeSession);

  return (
    <div className="space-y-5">
      <PageTop
        title="Sessions & MFA"
        subtitle="Active control-plane operator sessions"
      />
      <TableCard title="Sessions" tableName="operator_sessions">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Operator</th>
              <th className="px-4 py-2.5">IP</th>
              <th className="px-4 py-2.5">MFA verified</th>
              <th className="px-4 py-2.5">Last active</th>
              <th className="px-5 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sessions.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 text-slate-900">
                  {s.operator} {s.current ? '(current)' : ''}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-700">{s.ip}</td>
                <td className="px-4 py-3 text-slate-700">{s.mfaVerified ? 'yes' : 'no'}</td>
                <td className="px-4 py-3 text-slate-700">{s.lastActive}</td>
                <td className="px-5 py-3 text-right">
                  {!s.current ? (
                    <button
                      type="button"
                      onClick={() => {
                        revokeSession(s.id);
                        toast.info(`Revoked session for ${s.operator}`);
                      }}
                      className="text-xs font-medium text-red-600 hover:underline"
                    >
                      Revoke
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

export function InvitationsView() {
  const invitations = useSuperAdminStore((s) => s.invitations);
  const tenants = useSuperAdminStore((s) => s.tenants);
  const sendInvitation = useSuperAdminStore((s) => s.sendInvitation);
  const resendInvitation = useSuperAdminStore((s) => s.resendInvitation);
  const revokeInvitation = useSuperAdminStore((s) => s.revokeInvitation);

  const [open, setOpen] = useState(false);
  const [college, setCollege] = useState('');
  const [type, setType] = useState<'college admin' | 'member'>('college admin');

  const pendingOrExpired = invitations.find((i) => i.status === 'pending' || i.status === 'expired');

  const handleOpen = () => {
    setCollege(tenants[0]?.name.split(' ')[0] ?? 'Cedar Valley');
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!college.trim()) return;
    sendInvitation({ college, type });
    toast.success(`Invitation sent to ${college}`);
    setOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageTop
        title="Invitations"
        subtitle="Platform-routed invitations"
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={handleOpen}>
              Send invitation
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                if (!pendingOrExpired) {
                  toast.info('No pending or expired invitations to resend');
                  return;
                }
                resendInvitation(pendingOrExpired.id);
                toast.success(`Resent invitation for ${pendingOrExpired.college}`);
              }}
            >
              Resend
            </Button>
            <Button
              variant="dangerOutline"
              size="sm"
              onClick={() => {
                if (!pendingOrExpired) {
                  toast.info('No active invitation to revoke');
                  return;
                }
                revokeInvitation(pendingOrExpired.id);
                toast.info(`Revoked invitation for ${pendingOrExpired.college}`);
              }}
            >
              Revoke invitation
            </Button>
          </>
        }
      />
      <TableCard title="Invitations" tableName="invitations">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">College</th>
              <th className="px-4 py-2.5">Type</th>
              <th className="px-4 py-2.5">Invited by</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-5 py-2.5">Expires</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invitations.map((inv) => (
              <tr key={inv.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 text-slate-900">{inv.college}</td>
                <td className="px-4 py-3 text-slate-700">{inv.type}</td>
                <td className="px-4 py-3 text-slate-700">{inv.invitedBy}</td>
                <td className="px-4 py-3 text-slate-700">{inv.status}</td>
                <td className="px-5 py-3 text-slate-700">{inv.expires}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>

      <Modal open={open} onOpenChange={setOpen} title="Send invitation">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="College" required>
            <Input value={college} onChange={(e) => setCollege(e.target.value)} required />
          </Field>
          <Field label="Type">
            <Select
              value={type}
              onChange={(e) => setType(e.target.value as 'college admin' | 'member')}
            >
              <option value="college admin">college admin</option>
              <option value="member">member</option>
            </Select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Send invitation</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function ChallengesOAuthView() {
  const authChallenges = useSuperAdminStore((s) => s.authChallenges);
  const oauthAttempts = useSuperAdminStore((s) => s.oauthAttempts);

  return (
    <div className="space-y-5">
      <PageTop
        title="Challenges and sign-in attempts"
        subtitle="Read-only troubleshooting view"
      />
      <TableCard title="Challenges" tableName="auth_challenges">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Type</th>
              <th className="px-4 py-2.5">College</th>
              <th className="px-4 py-2.5">Attempts</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-5 py-2.5">Expires</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {authChallenges.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 text-slate-900">{c.type}</td>
                <td className="px-4 py-3 text-slate-700">{c.college}</td>
                <td className="px-4 py-3 text-slate-700">{c.attempts}</td>
                <td className="px-4 py-3 text-slate-700">{c.status}</td>
                <td className="px-5 py-3 text-slate-700">{c.expires}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>

      <TableCard title="OAuth attempts" tableName="oauth_login_attempts">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">College</th>
              <th className="px-4 py-2.5">Provider</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-5 py-2.5">Expires</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {oauthAttempts.map((o) => (
              <tr key={o.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 text-slate-900">{o.college}</td>
                <td className="px-4 py-3 text-slate-700">{o.provider}</td>
                <td className="px-4 py-3 text-slate-700">{o.status}</td>
                <td className="px-5 py-3 text-slate-700">{o.expires}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

export function AuditLogView() {
  const auditLogs = useSuperAdminStore((s) => s.auditLogs);
  const [filterOpen, setFilterOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = auditLogs.filter((entry) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      entry.identity.toLowerCase().includes(q) ||
      entry.college.toLowerCase().includes(q) ||
      entry.event.toLowerCase().includes(q) ||
      entry.correlation.toLowerCase().includes(q)
    );
  });

  const handleExport = () => {
    const header = 'Time,Identity,College,Event,Result,IP,Correlation\n';
    const rows = filtered
      .map(
        (r) =>
          `${r.time},${r.identity},${r.college},${r.event},${r.result},${r.ip},${r.correlation}`,
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'auth-audit-log.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported audit log range');
  };

  return (
    <div className="space-y-5">
      <PageTop
        title="Authentication audit log"
        subtitle="Append-only. Filter by college, identity, event or correlation ID"
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setFilterOpen((v) => !v)}>
              Filter events
            </Button>
            <Button variant="secondary" size="sm" onClick={handleExport}>
              Export range
            </Button>
          </>
        }
      />

      {filterOpen && (
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by identity, college, event, or correlation ID (e.g. c-1001)"
          />
        </div>
      )}

      <TableCard title="Events" tableName="auth_audit_logs">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Time</th>
              <th className="px-4 py-2.5">Identity</th>
              <th className="px-4 py-2.5">College</th>
              <th className="px-4 py-2.5">Event</th>
              <th className="px-4 py-2.5">Result</th>
              <th className="px-4 py-2.5">IP</th>
              <th className="px-5 py-2.5">Correlation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((log) => (
              <tr key={log.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 text-slate-700">{log.time}</td>
                <td className="px-4 py-3 text-slate-900">{log.identity}</td>
                <td className="px-4 py-3 text-slate-700">{log.college}</td>
                <td className="px-4 py-3 text-slate-700">{log.event}</td>
                <td className="px-4 py-3 text-slate-700">{log.result}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-700">{log.ip}</td>
                <td className="px-5 py-3 font-mono text-xs text-slate-700">{log.correlation}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}
