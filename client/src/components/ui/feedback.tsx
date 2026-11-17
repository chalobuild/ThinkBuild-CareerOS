import { AlertCircle, AlertTriangle, CheckCircle2, ChevronRight, Inbox, Info, Loader2, RefreshCw, X } from 'lucide-react';
import * as React from 'react';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useToasts } from '@/store/toast';
import { Button } from './button';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function PageHeader({
  title,
  description,
  breadcrumbs,
  badge,
  actions,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-6 space-y-2', className)}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumbs" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {breadcrumbs.map((b, i) => (
            <React.Fragment key={i}>
              {i > 0 && <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground/60" />}
              {b.href ? (
                <a href={b.href} className="hover:text-foreground transition-colors">
                  {b.label}
                </a>
              ) : (
                <span className="text-foreground font-medium">{b.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-foreground truncate">{title}</h1>
            {badge && <div>{badge}</div>}
          </div>
          {description && (
            <div className="mt-1 text-xs text-muted-foreground max-w-2xl leading-relaxed">{description}</div>
          )}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon: Icon = Inbox,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ElementType;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/60 px-6 py-14 text-center shadow-subtle',
        className,
      )}
    >
      <div className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground/80 shadow-subtle">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="mt-3.5 text-sm font-semibold text-foreground">{title}</h2>
      {description && <p className="mt-1.5 max-w-sm text-xs text-muted-foreground leading-relaxed">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  className,
}: {
  error: unknown;
  onRetry?: () => void;
  className?: string;
}) {
  const msg = error instanceof ApiError ? error.message : 'Something went wrong while loading this data.';
  const code = error instanceof ApiError ? error.code : undefined;
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-3.5 rounded-xl border border-danger/30 bg-danger-soft/60 p-4 shadow-subtle text-sm',
        className,
      )}
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-danger leading-tight">Unable to load data</p>
        <p className="mt-1 text-xs text-foreground/85 leading-relaxed">{msg}</p>
        {code && <span className="mt-1.5 inline-block font-mono text-2xs text-danger/80">Code: {code}</span>}
      </div>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry} icon={<RefreshCw className="h-3 w-3" />}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function Spinner({ size = 'md', className }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const sz = { sm: 'h-3.5 w-3.5', md: 'h-5 w-5', lg: 'h-8 w-8' }[size];
  return <Loader2 className={cn('animate-spin text-accent', sz, className)} aria-label="Loading..." />;
}

export function ProgressBar({
  value,
  max = 100,
  label,
  tone = 'accent',
  className,
}: {
  value: number;
  max?: number;
  label?: string;
  tone?: 'accent' | 'success' | 'warning' | 'danger';
  className?: string;
}) {
  const pct = Math.min(Math.max(Math.round((value / max) * 100), 0), 100);
  const barColor = {
    accent: 'bg-accent',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
  }[tone];

  return (
    <div className={cn('space-y-1.5 w-full', className)}>
      {label && (
        <div className="flex justify-between text-xs font-medium">
          <span className="text-muted-foreground">{label}</span>
          <span className="tabular-nums text-foreground">{pct}%</span>
        </div>
      )}
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={cn('h-full transition-all duration-300 ease-out rounded-full', barColor)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function Toaster() {
  const { toasts, dismiss } = useToasts();
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[999] flex w-88 max-w-[calc(100vw-2rem)] flex-col gap-2.5" aria-live="polite">
      {toasts.map((t) => {
        const Icon = t.kind === 'success' ? CheckCircle2 : t.kind === 'error' ? AlertCircle : Info;
        const toneClass =
          t.kind === 'success'
            ? 'border-success/30 bg-card text-foreground'
            : t.kind === 'error'
            ? 'border-danger/30 bg-card text-foreground'
            : 'border-accent/30 bg-card text-foreground';
        const iconColor =
          t.kind === 'success' ? 'text-success' : t.kind === 'error' ? 'text-danger' : 'text-accent';

        return (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-floating duration-200 animate-in fade-in slide-in-from-bottom-2',
              toneClass,
            )}
          >
            <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', iconColor)} />
            <p className="flex-1 text-xs font-medium leading-relaxed">{t.message}</p>
            <button
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss toast"
              className="text-muted-foreground hover:text-foreground -mr-1 -mt-0.5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
