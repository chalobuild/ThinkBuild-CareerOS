import * as DM from '@radix-ui/react-dropdown-menu';
import {
  Bell, ChevronDown, LogOut, Menu, Plus, Search, Sparkles, User, X,
  Briefcase, CalendarDays, Upload, Handshake, Bookmark, Building2, ChevronRight,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAct, useGet } from '@/hooks/useApi';
import { api } from '@/lib/api';
import { cn, initials } from '@/lib/utils';
import { useAuth } from '@/store/auth';
import { getBreadcrumb, NAV_SECTIONS, ROLE_LABEL } from './nav';
import { CommandPalette } from './CommandPalette';

interface Notif {
  id: string;
  title: string;
  body?: string;
  link?: string;
  readAt: string | null;
  createdAt: string;
}

function Notifications() {
  const { data } = useGet<{ items: Notif[]; unread: number }>('/notifications');
  const readAll = useAct(() => api.post('/notifications/read-all'), { invalidate: ['/notifications'] });
  const navigate = useNavigate();

  return (
    <DM.Root onOpenChange={(o) => o && data?.unread && readAll.mutate()}>
      <DM.Trigger
        className="relative rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-1 focus-visible:ring-accent"
        aria-label={`Notifications${data?.unread ? `, ${data.unread} unread` : ''}`}
      >
        <Bell className="h-4 w-4" />
        {!!data?.unread && (
          <span className="absolute right-1.5 top-1.5 flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
          </span>
        )}
      </DM.Trigger>
      <DM.Portal>
        <DM.Content
          align="end"
          sideOffset={8}
          className="z-50 max-h-96 w-84 overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-floating animate-in fade-in zoom-in-95"
        >
          <div className="flex items-center justify-between border-b border-border/80 px-3.5 py-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Notifications</span>
            {!!data?.unread && (
              <Badge tone="accent" className="text-2xs font-semibold">
                {data.unread} new
              </Badge>
            )}
          </div>
          {data?.items.length ? (
            <div className="divide-y divide-border/60 py-1">
              {data.items.map((n) => (
                <DM.Item
                  key={n.id}
                  onSelect={() => n.link && navigate(n.link)}
                  className="cursor-pointer px-3.5 py-2.5 outline-none transition-colors hover:bg-muted/60 data-[highlighted]:bg-muted/60 rounded-md"
                >
                  <div className={cn('text-xs font-medium text-foreground leading-snug', !n.readAt && 'text-accent font-semibold')}>
                    {n.title}
                  </div>
                  {n.body && <div className="mt-1 line-clamp-2 text-2xs text-muted-foreground leading-normal">{n.body}</div>}
                </DM.Item>
              ))}
            </div>
          ) : (
            <div className="px-4 py-8 text-center text-xs text-muted-foreground">You're all caught up. No new notifications.</div>
          )}
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  );
}

function QuickActions() {
  const { user } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;

  return (
    <DM.Root>
      <DM.Trigger asChild>
        <Button size="sm" variant="primary" className="hidden sm:inline-flex items-center gap-1.5 shadow-subtle">
          <Plus className="h-3.5 w-3.5" />
          <span>Action</span>
          <ChevronDown className="h-3 w-3 opacity-70" />
        </Button>
      </DM.Trigger>
      <DM.Portal>
        <DM.Content
          align="end"
          sideOffset={8}
          className="z-50 w-52 rounded-xl border border-border bg-card p-1.5 shadow-floating animate-in fade-in zoom-in-95 text-xs"
        >
          {user.role === 'TPO' && (
            <>
              <DM.Item
                onSelect={() => navigate('/tpo/drives')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted/60 outline-none"
              >
                <CalendarDays className="h-3.5 w-3.5 text-accent" />
                Schedule Placement Drive
              </DM.Item>
              <DM.Item
                onSelect={() => navigate('/tpo/opportunities/new')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted/60 outline-none"
              >
                <Briefcase className="h-3.5 w-3.5 text-accent" />
                Post New Opportunity
              </DM.Item>
              <DM.Item
                onSelect={() => navigate('/tpo/students')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted/60 outline-none"
              >
                <Upload className="h-3.5 w-3.5 text-accent" />
                Import Student Cohort
              </DM.Item>
            </>
          )}

          {user.role === 'STUDENT' && (
            <>
              <DM.Item
                onSelect={() => navigate('/student/opportunities')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted/60 outline-none"
              >
                <Briefcase className="h-3.5 w-3.5 text-accent" />
                Browse Opportunities
              </DM.Item>
              <DM.Item
                onSelect={() => navigate('/student/ai')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted/60 outline-none"
              >
                <Sparkles className="h-3.5 w-3.5 text-accent" />
                AI Career Coach
              </DM.Item>
              <DM.Item
                onSelect={() => navigate('/student/network')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted/60 outline-none"
              >
                <Handshake className="h-3.5 w-3.5 text-accent" />
                Request Alumni Mentorship
              </DM.Item>
            </>
          )}

          {user.role === 'RECRUITER' && (
            <>
              <DM.Item
                onSelect={() => navigate('/recruiter/opportunities/new')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted/60 outline-none"
              >
                <Briefcase className="h-3.5 w-3.5 text-accent" />
                Post Job or Internship
              </DM.Item>
              <DM.Item
                onSelect={() => navigate('/recruiter/candidates')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted/60 outline-none"
              >
                <Search className="h-3.5 w-3.5 text-accent" />
                Search Eligible Talent
              </DM.Item>
            </>
          )}

          {user.role === 'ALUMNI' && (
            <>
              <DM.Item
                onSelect={() => navigate('/alumni/referrals')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted/60 outline-none"
              >
                <Bookmark className="h-3.5 w-3.5 text-accent" />
                Post Referral Opportunity
              </DM.Item>
              <DM.Item
                onSelect={() => navigate('/alumni/events')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted/60 outline-none"
              >
                <CalendarDays className="h-3.5 w-3.5 text-accent" />
                Host Campus Talk / Event
              </DM.Item>
            </>
          )}

          {user.role === 'SUPER_ADMIN' && (
            <>
              <DM.Item
                onSelect={() => navigate('/admin/colleges')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted/60 outline-none"
              >
                <Building2 className="h-3.5 w-3.5 text-accent" />
                Onboard New College
              </DM.Item>
              <DM.Item
                onSelect={() => navigate('/admin/plans')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted/60 outline-none"
              >
                <Plus className="h-3.5 w-3.5 text-accent" />
                Create Subscription Plan
              </DM.Item>
            </>
          )}
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  );
}

export function AppShell() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return null;
  const groups = NAV_SECTIONS[user.role] ?? [];
  const breadcrumbs = getBreadcrumb(user.role, location.pathname);

  const sidebar = (
    <nav className="flex h-full flex-col justify-between" aria-label="Main Navigation">
      <div className="flex flex-col min-h-0">
        {/* Brand header */}
        <div className="flex h-14 shrink-0 items-center justify-between px-4 border-b border-border/70">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight text-foreground hover:opacity-90 transition-opacity">
            <span className="grid h-6 w-6 place-items-center rounded-md bg-accent text-xs font-bold text-accent-foreground shadow-subtle">
              C
            </span>
            <span className="text-sm font-bold tracking-tight">CareerOS</span>
            <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground/80 rounded bg-muted px-1.5 py-0.5">
              ThinkBuild
            </span>
          </Link>
        </div>

        {/* Workspace context badge */}
        {(user.college || user.company) && (
          <div className="mx-3 mt-3 mb-2 rounded-lg border border-border/80 bg-muted/30 p-2.5 text-xs">
            <div className="font-semibold text-foreground truncate leading-tight">
              {user.college?.name ?? user.company?.name}
            </div>
            <div className="mt-1 flex items-center justify-between text-2xs text-muted-foreground">
              <span className="font-medium text-accent">
                {user.college ? 'Campus Tenant' : 'Corporate Account'}
              </span>
              {user.college && <span className="font-mono bg-muted px-1.5 py-0.2 rounded">{user.college.code}</span>}
            </div>
          </div>
        )}

        {/* Categorized Navigation */}
        <div className="flex-1 overflow-y-auto px-2 py-2 space-y-4">
          {groups.map((group) => (
            <div key={group.section} className="space-y-0.5">
              <div className="px-2.5 py-1 text-2xs font-semibold uppercase tracking-wider text-muted-foreground/70">
                {group.section}
              </div>
              {group.items.map((i) => (
                <NavLink
                  key={i.to}
                  to={i.to}
                  end={i.end}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'group flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-muted-foreground transition-all duration-150 hover:bg-muted hover:text-foreground',
                      isActive && 'bg-accent text-accent-foreground font-semibold shadow-subtle hover:bg-accent hover:text-accent-foreground',
                    )
                  }
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <i.icon className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-105" aria-hidden="true" />
                    <span className="truncate">{i.label}</span>
                  </div>
                  {i.badge && (
                    <Badge tone="accent" className="text-2xs py-0">
                      {i.badge}
                    </Badge>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* User summary footer */}
      <div className="shrink-0 border-t border-border/70 p-3">
        <div className="flex items-center gap-2.5 rounded-lg p-1.5 hover:bg-muted/50 transition-colors">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent">
            {initials(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-foreground leading-tight">{user.name}</div>
            <div className="truncate text-2xs text-muted-foreground">{ROLE_LABEL[user.role]}</div>
          </div>
        </div>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-background">
      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-border bg-card shadow-subtle lg:block">
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-foreground/30 backdrop-blur-xs" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-card shadow-modal duration-200 animate-in slide-in-from-left">
            {sidebar}
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card/85 px-4 sm:px-6 backdrop-blur-md shadow-subtle">
          <div className="flex items-center gap-3">
            <button
              className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
              onClick={() => setOpen((o) => !o)}
              aria-label="Toggle navigation menu"
            >
              {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            {/* Breadcrumb Navigation */}
            <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground">
              {breadcrumbs.map((b, idx) => (
                <span key={b.to} className="flex items-center gap-1.5">
                  {idx > 0 && <ChevronRight className="h-3 w-3 text-muted-foreground/50" />}
                  <span className={idx === breadcrumbs.length - 1 ? 'font-medium text-foreground' : 'hover:text-foreground'}>
                    {b.label}
                  </span>
                </span>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {/* Global Search trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              aria-label="Search"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Search...</span>
              <kbd className="hidden md:inline-flex items-center gap-0.5 rounded border border-border bg-background px-1.5 py-0.2 text-2xs font-mono">
                ⌘K
              </kbd>
            </button>

            <QuickActions />

            <div className="h-4 w-px bg-border/80 mx-1" />

            <Notifications />

            <DM.Root>
              <DM.Trigger className="flex items-center gap-2 rounded-lg p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-1 focus-visible:ring-accent">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent">
                  {initials(user.name)}
                </span>
                <span className="hidden text-xs font-medium text-foreground sm:block max-w-[120px] truncate">
                  {user.name}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </DM.Trigger>
              <DM.Portal>
                <DM.Content
                  align="end"
                  sideOffset={8}
                  className="z-50 w-64 rounded-xl border border-border bg-card p-1.5 shadow-floating animate-in fade-in zoom-in-95"
                >
                  <div className="px-2.5 py-2">
                    <div className="text-xs font-semibold text-foreground leading-tight">{user.name}</div>
                    <div className="truncate text-2xs text-muted-foreground mt-0.5">{user.email}</div>
                    <div className="mt-2 flex items-center gap-1.5">
                      <Badge tone="neutral" className="text-2xs font-medium">
                        {ROLE_LABEL[user.role]}
                      </Badge>
                      <Badge tone={user.status === 'ACTIVE' ? 'success' : 'warning'} className="text-2xs font-medium">
                        {user.status}
                      </Badge>
                    </div>
                  </div>
                  <DM.Separator className="my-1.5 h-px bg-border" />
                  <DM.Item
                    onSelect={async () => {
                      await logout();
                      navigate('/login');
                    }}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-danger outline-none transition-colors hover:bg-danger-soft data-[highlighted]:bg-danger-soft"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </DM.Item>
                </DM.Content>
              </DM.Portal>
            </DM.Root>
          </div>
        </header>

        {user.status === 'PENDING' && (
          <div className="border-b border-warning/30 bg-warning-soft px-4 py-2.5 text-xs text-warning font-medium flex items-center justify-between">
            <span>Your account is awaiting approval from your placement cell or administrator.</span>
            <Badge tone="warning">Pending Approval</Badge>
          </div>
        )}

        <main className="mx-auto max-w-7xl w-full p-4 sm:p-6 lg:p-8 flex-1">
          <Outlet />
        </main>

        <footer className="border-t border-border/60 py-3 px-6 text-center text-2xs text-muted-foreground">
          <span>CareerOS · Enterprise Campus-to-Career SaaS Platform · Developed by ThinkBuild</span>
        </footer>
      </div>
    </div>
  );
}
