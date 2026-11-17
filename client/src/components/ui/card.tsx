import * as React from 'react';
import { cn } from '@/lib/utils';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';

export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...p }, ref) => (
    <div
      ref={ref}
      className={cn(
        'rounded-xl border border-border bg-card text-card-foreground shadow-card transition-all duration-150',
        className,
      )}
      {...p}
    />
  ),
);
Card.displayName = 'Card';

export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...p }, ref) => (
    <div
      ref={ref}
      className={cn('flex items-center justify-between gap-3 border-b border-border/80 px-5 py-3.5', className)}
      {...p}
    />
  ),
);
CardHeader.displayName = 'CardHeader';

export const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...p }, ref) => (
    <h2 ref={ref} className={cn('text-sm font-semibold tracking-tight text-foreground', className)} {...p} />
  ),
);
CardTitle.displayName = 'CardTitle';

export const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...p }, ref) => (
    <p ref={ref} className={cn('text-xs text-muted-foreground', className)} {...p} />
  ),
);
CardDescription.displayName = 'CardDescription';

export const CardBody = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...p }, ref) => <div ref={ref} className={cn('p-5', className)} {...p} />,
);
CardBody.displayName = 'CardBody';

export const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...p }, ref) => (
    <div
      ref={ref}
      className={cn('flex items-center justify-between border-t border-border/80 px-5 py-3 text-xs text-muted-foreground', className)}
      {...p}
    />
  ),
);
CardFooter.displayName = 'CardFooter';

// ── Badges ──
const tones = {
  neutral: 'bg-muted text-muted-foreground border-transparent',
  accent: 'bg-accent-soft text-accent border-accent/20',
  success: 'bg-success-soft text-success border-success/20',
  warning: 'bg-warning-soft text-warning border-warning/20',
  danger: 'bg-danger-soft text-danger border-danger/20',
  purple: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800',
  cyan: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: keyof typeof tones;
  dot?: boolean;
}

export const Badge = ({ tone = 'neutral', dot = false, className, children, ...p }: BadgeProps) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium tracking-tight select-none',
      tones[tone],
      className,
    )}
    {...p}
  >
    {dot && (
      <span
        className={cn(
          'h-1.5 w-1.5 rounded-full shrink-0',
          tone === 'success' && 'bg-success',
          tone === 'warning' && 'bg-warning',
          tone === 'danger' && 'bg-danger',
          tone === 'accent' && 'bg-accent',
          tone === 'neutral' && 'bg-muted-foreground',
          tone === 'purple' && 'bg-purple-600',
          tone === 'cyan' && 'bg-cyan-600',
        )}
      />
    )}
    {children}
  </span>
);

export const Skeleton = ({ className }: { className?: string }) => (
  <div className={cn('animate-pulse rounded-md bg-muted/80', className)} />
);

// ── Status Badges with Automatic Tone & Formatting ──
const statusConfig: Record<string, { tone: keyof typeof tones; label?: string }> = {
  // Applications
  APPLIED: { tone: 'neutral', label: 'Applied' },
  UNDER_REVIEW: { tone: 'accent', label: 'Under Review' },
  SHORTLISTED: { tone: 'purple', label: 'Shortlisted' },
  INTERVIEW_SCHEDULED: { tone: 'warning', label: 'Interview Scheduled' },
  OFFERED: { tone: 'success', label: 'Offered' },
  SELECTED: { tone: 'success', label: 'Selected' },
  REJECTED: { tone: 'danger', label: 'Rejected' },
  WITHDRAWN: { tone: 'neutral', label: 'Withdrawn' },

  // Verification & Statuses
  VERIFIED: { tone: 'success', label: 'Verified' },
  PENDING: { tone: 'warning', label: 'Pending' },
  ACTIVE: { tone: 'success', label: 'Active' },
  SUSPENDED: { tone: 'danger', label: 'Suspended' },
  PUBLISHED: { tone: 'success', label: 'Published' },
  DRAFT: { tone: 'neutral', label: 'Draft' },
  CLOSED: { tone: 'neutral', label: 'Closed' },
  PENDING_VERIFICATION: { tone: 'warning', label: 'Needs Verification' },

  // Placement
  PLACED: { tone: 'success', label: 'Placed' },
  UNPLACED: { tone: 'neutral', label: 'Unplaced' },
  OPTED_OUT: { tone: 'neutral', label: 'Opted Out' },

  // Drives
  SCHEDULED: { tone: 'accent', label: 'Scheduled' },
  ONGOING: { tone: 'warning', label: 'Ongoing' },
  COMPLETED: { tone: 'success', label: 'Completed' },
  CANCELLED: { tone: 'danger', label: 'Cancelled' },

  // Mentorship & Referrals
  ACCEPTED: { tone: 'success', label: 'Accepted' },
  DECLINED: { tone: 'danger', label: 'Declined' },
  OPEN: { tone: 'accent', label: 'Open' },

  // Subscription
  TRIALING: { tone: 'cyan', label: 'Trial' },
  PAST_DUE: { tone: 'danger', label: 'Past Due' },
};

export const StatusBadge = ({ status, className }: { status: string; className?: string }) => {
  const conf = statusConfig[status] ?? {
    tone: 'neutral' as const,
    label: status.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()),
  };
  return (
    <Badge tone={conf.tone} dot className={className}>
      {conf.label ?? status}
    </Badge>
  );
};

// ── Stat Card (Linear / Stripe style metric tile) ──
export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  hint?: string;
  trend?: { value: number; label?: string; direction?: 'up' | 'down' | 'neutral' };
  icon?: React.ReactNode;
  loading?: boolean;
  className?: string;
}

export function StatCard({ label, value, hint, trend, icon, loading, className }: StatCardProps) {
  return (
    <Card className={cn('p-5 relative overflow-hidden', className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
        {icon && <div className="text-muted-foreground/60">{icon}</div>}
      </div>
      {loading ? (
        <div className="mt-3 space-y-2">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-3 w-36" />
        </div>
      ) : (
        <>
          <div className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-foreground">{value ?? '—'}</div>
          {(hint || trend) && (
            <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              {trend && (
                <span
                  className={cn(
                    'inline-flex items-center font-medium',
                    trend.direction === 'up' && 'text-success',
                    trend.direction === 'down' && 'text-danger',
                    trend.direction === 'neutral' && 'text-muted-foreground',
                  )}
                >
                  {trend.direction === 'up' && <ArrowUpRight className="h-3.5 w-3.5 mr-0.5" />}
                  {trend.direction === 'down' && <ArrowDownRight className="h-3.5 w-3.5 mr-0.5" />}
                  {trend.direction === 'neutral' && <Minus className="h-3 w-3 mr-0.5" />}
                  {trend.value > 0 ? `+${trend.value}%` : `${trend.value}%`}
                  {trend.label && <span className="ml-1 text-muted-foreground font-normal">{trend.label}</span>}
                </span>
              )}
              {hint && <span>{hint}</span>}
            </div>
          )}
        </>
      )}
    </Card>
  );
}
