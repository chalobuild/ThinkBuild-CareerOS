import {
  CalendarDays, CheckCircle2, Circle, Megaphone, Briefcase, Sparkles, Handshake,
  ArrowRight, ShieldCheck, Clock, FileText, Check, AlertCircle, Building2
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardBody, CardHeader, CardTitle, CardDescription, Skeleton, StatCard, StatusBadge, Badge } from '@/components/ui/card';
import { ErrorState, PageHeader } from '@/components/ui/feedback';
import { Button } from '@/components/ui/button';
import { useGet } from '@/hooks/useApi';
import { fmtDate, fmtDateTime } from '@/lib/utils';
import { useAuth } from '@/store/auth';

interface Dash {
  verification: string;
  placementStatus: string;
  completeness: number;
  checklist: { key: string; label: string; done: boolean }[];
  applicationsByStatus: Record<string, number>;
  upcomingDrives: { id: string; title: string; companyName: string; scheduledAt: string; venue?: string }[];
  announcements: { id: string; title: string; body: string; createdAt: string }[];
  openOpportunities: number;
}

export default function StudentHome() {
  const { user } = useAuth();
  const { data, isLoading, error, refetch } = useGet<Dash>('/students/me/dashboard');

  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const totalApps = data ? Object.values(data.applicationsByStatus).reduce((a, b) => a + b, 0) : 0;
  const inProgress = data ? (data.applicationsByStatus.SHORTLISTED ?? 0) + (data.applicationsByStatus.INTERVIEW_SCHEDULED ?? 0) + (data.applicationsByStatus.UNDER_REVIEW ?? 0) : 0;
  const offersCount = data ? (data.applicationsByStatus.OFFERED ?? 0) + (data.applicationsByStatus.SELECTED ?? 0) : 0;

  return (
    <div className="space-y-6">
      {/* Enterprise Workspace Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/60 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Welcome back, {user?.name.split(' ')[0]}
            </h1>
            {data && <StatusBadge status={data.placementStatus} />}
          </div>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            {user?.college?.name ? `${user.college.name} Placement Portal` : 'Your Campus-to-Career Workspace'} · Live application tracking & campus drives
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button asChild size="sm" variant="outline">
            <Link to="/student/profile">
              <FileText className="h-3.5 w-3.5" />
              Manage Resume
            </Link>
          </Button>
          <Button asChild size="sm" variant="primary">
            <Link to="/student/opportunities">
              <Briefcase className="h-3.5 w-3.5" />
              Explore Jobs
            </Link>
          </Button>
        </div>
      </div>

      {/* Verification Status Alert Banner */}
      {data && data.verification !== 'VERIFIED' && (
        <div className="rounded-xl border border-warning/40 bg-warning-soft/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-warning shadow-subtle">
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-warning mt-0.5 sm:mt-0" />
            <div>
              <span className="font-semibold text-foreground">Profile Verification Status: {data.verification}</span>
              <p className="text-muted-foreground mt-0.5">
                Your placement cell verifies your academic profile before you can apply to on-campus drives. Make sure your profile details are accurate.
              </p>
            </div>
          </div>
          <Button asChild size="sm" variant="outline" className="border-warning/40 text-warning hover:bg-warning-soft shrink-0">
            <Link to="/student/profile">Review Profile</Link>
          </Button>
        </div>
      )}

      {/* KPI Stat Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Open Opportunities"
          value={data?.openOpportunities}
          hint="On & off-campus roles"
          loading={isLoading}
        />
        <StatCard
          label="Total Applications"
          value={totalApps}
          hint="Applications submitted"
          loading={isLoading}
        />
        <StatCard
          label="Active In-Progress"
          value={inProgress}
          hint="Review, shortlist, interview"
          loading={isLoading}
        />
        <StatCard
          label="Offers & Selections"
          value={offersCount}
          hint="Job & internship offers"
          loading={isLoading}
        />
      </div>

      {/* Core Workspace Sections Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Profile Strength & Verification Card */}
        <Card className="lg:col-span-1 shadow-card">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-sm">Profile Completeness</CardTitle>
              <CardDescription className="text-2xs">Requirements for campus drive eligibility</CardDescription>
            </div>
            {data && <StatusBadge status={data.verification} />}
          </CardHeader>
          <CardBody className="space-y-4 pt-1">
            {isLoading ? (
              <Skeleton className="h-36" />
            ) : (
              <>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground font-medium">Readiness Score</span>
                    <span className="font-bold tabular-nums text-foreground">{data!.completeness}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-accent transition-all duration-500 ease-out"
                      style={{ width: `${data!.completeness}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-lg border border-border/70 divide-y divide-border/60 bg-muted/20">
                  {data!.checklist.map((c) => (
                    <div key={c.key} className="flex items-center justify-between px-3 py-2 text-xs">
                      <div className="flex items-center gap-2">
                        {c.done ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-success shrink-0" />
                        ) : (
                          <Circle className="h-3.5 w-3.5 text-muted-foreground/40 shrink-0" />
                        )}
                        <span className={c.done ? 'text-muted-foreground' : 'font-medium text-foreground'}>
                          {c.label}
                        </span>
                      </div>
                      {c.done ? (
                        <Badge tone="success" className="text-2xs py-0">Completed</Badge>
                      ) : (
                        <Badge tone="neutral" className="text-2xs py-0">Pending</Badge>
                      )}
                    </div>
                  ))}
                </div>

                <Button asChild size="sm" variant="secondary" className="w-full">
                  <Link to="/student/profile" className="flex items-center justify-center gap-1.5">
                    Update Profile & Upload Resume
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </Button>
              </>
            )}
          </CardBody>
        </Card>

        {/* Upcoming Placement Drives */}
        <Card className="lg:col-span-1 shadow-card">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-sm flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 text-accent" />
                Upcoming Campus Drives
              </CardTitle>
              <CardDescription className="text-2xs">Scheduled corporate visits & rounds</CardDescription>
            </div>
            <Button asChild size="xs" variant="ghost">
              <Link to="/student/drives">View all</Link>
            </Button>
          </CardHeader>
          <CardBody className="space-y-3 pt-1">
            {isLoading ? (
              <Skeleton className="h-36" />
            ) : data!.upcomingDrives.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                <CalendarDays className="mx-auto h-8 w-8 text-muted-foreground/30 mb-2" />
                <p>No campus drives scheduled right now.</p>
                <p className="text-2xs text-muted-foreground/80 mt-1">
                  You'll be notified immediately when your placement cell schedules a company drive.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {data!.upcomingDrives.map((d) => (
                  <div key={d.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="font-semibold text-xs text-foreground">{d.companyName}</div>
                      <Badge tone="accent" className="text-2xs font-mono">{fmtDate(d.scheduledAt)}</Badge>
                    </div>
                    <div className="text-2xs text-muted-foreground">
                      {d.title} {d.venue ? `· Venue: ${d.venue}` : '· On-campus drive'}
                    </div>
                    <div className="text-2xs text-muted-foreground/80">
                      Time: {fmtDateTime(d.scheduledAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        {/* Official Placement Cell Announcements */}
        <Card className="lg:col-span-1 shadow-card">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-sm flex items-center gap-1.5">
                <Megaphone className="h-4 w-4 text-accent" />
                Placement Announcements
              </CardTitle>
              <CardDescription className="text-2xs">Official notices & platform alerts</CardDescription>
            </div>
            <Button asChild size="xs" variant="ghost">
              <Link to="/student/drives">All notices</Link>
            </Button>
          </CardHeader>
          <CardBody className="space-y-3 pt-1">
            {isLoading ? (
              <Skeleton className="h-36" />
            ) : data!.announcements.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                <Megaphone className="mx-auto h-8 w-8 text-muted-foreground/30 mb-2" />
                <p>No new announcements from your placement cell.</p>
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {data!.announcements.map((a) => (
                  <div key={a.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-foreground truncate">{a.title}</span>
                      <span className="text-2xs text-muted-foreground/70 shrink-0">{fmtDate(a.createdAt)}</span>
                    </div>
                    <p className="text-2xs text-muted-foreground line-clamp-2 leading-relaxed">
                      {a.body}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Quick Launchpad & Career Actions */}
      <div className="rounded-xl border border-border/80 bg-muted/20 p-5 shadow-subtle">
        <div className="mb-3">
          <h2 className="text-sm font-bold text-foreground">Career Launchpad</h2>
          <p className="text-2xs text-muted-foreground">Quick access to essential career development tools</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            to="/student/opportunities"
            className="group flex flex-col justify-between rounded-lg border border-border/70 bg-card p-3.5 transition-all hover:border-accent/40 hover:shadow-subtle"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <Briefcase className="h-4 w-4 text-accent" />
                <Badge tone="accent" className="text-2xs">{data?.openOpportunities ?? 0} active</Badge>
              </div>
              <div className="text-xs font-semibold text-foreground group-hover:text-accent transition-colors">
                Explore Postings
              </div>
              <div className="text-2xs text-muted-foreground mt-0.5">
                On-campus drives and curated off-campus roles
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1 text-2xs font-medium text-accent">
              View listings <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>

          <Link
            to="/student/applications"
            className="group flex flex-col justify-between rounded-lg border border-border/70 bg-card p-3.5 transition-all hover:border-accent/40 hover:shadow-subtle"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <Clock className="h-4 w-4 text-accent" />
                <Badge tone="neutral" className="text-2xs">{totalApps} tracked</Badge>
              </div>
              <div className="text-xs font-semibold text-foreground group-hover:text-accent transition-colors">
                My Applications
              </div>
              <div className="text-2xs text-muted-foreground mt-0.5">
                Real-time selection statuses and interview schedules
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1 text-2xs font-medium text-accent">
              Track progress <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>

          <Link
            to="/student/ai"
            className="group flex flex-col justify-between rounded-lg border border-border/70 bg-card p-3.5 transition-all hover:border-accent/40 hover:shadow-subtle"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <Sparkles className="h-4 w-4 text-accent" />
                <Badge tone="accent" className="text-2xs">AI Powered</Badge>
              </div>
              <div className="text-xs font-semibold text-foreground group-hover:text-accent transition-colors">
                AI Career Coach
              </div>
              <div className="text-2xs text-muted-foreground mt-0.5">
                Resume ATS score, skill gap checks & mock questions
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1 text-2xs font-medium text-accent">
              Launch coach <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>

          <Link
            to="/student/network"
            className="group flex flex-col justify-between rounded-lg border border-border/70 bg-card p-3.5 transition-all hover:border-accent/40 hover:shadow-subtle"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <Handshake className="h-4 w-4 text-accent" />
                <Badge tone="neutral" className="text-2xs">Campus Alumni</Badge>
              </div>
              <div className="text-xs font-semibold text-foreground group-hover:text-accent transition-colors">
                Mentors & Referrals
              </div>
              <div className="text-2xs text-muted-foreground mt-0.5">
                Connect with verified college alumni working in industry
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1 text-2xs font-medium text-accent">
              Find mentors <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
