import * as React from 'react';
import { Check, Circle, Clock, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface StepItem {
  key: string;
  label: string;
  description?: string;
  date?: string;
  status: 'complete' | 'current' | 'upcoming' | 'rejected';
}

export function HorizontalStepper({
  steps,
  className,
}: {
  steps: StepItem[];
  className?: string;
}) {
  return (
    <nav aria-label="Progress" className={cn('w-full', className)}>
      <ol className="flex items-center w-full">
        {steps.map((step, idx) => {
          const isLast = idx === steps.length - 1;
          const isComplete = step.status === 'complete';
          const isCurrent = step.status === 'current';
          const isRejected = step.status === 'rejected';

          return (
            <li
              key={step.key}
              className={cn(
                'relative flex items-center',
                !isLast ? 'flex-1 pr-4 sm:pr-8' : '',
              )}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={cn(
                    'grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold select-none transition-colors',
                    isComplete && 'bg-success text-white shadow-subtle',
                    isCurrent && 'bg-accent text-white ring-4 ring-accent-soft shadow-subtle',
                    isRejected && 'bg-danger text-white shadow-subtle',
                    step.status === 'upcoming' && 'border border-border bg-card text-muted-foreground',
                  )}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  {isComplete ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : isRejected ? (
                    <X className="h-3.5 w-3.5" />
                  ) : isCurrent ? (
                    <Clock className="h-3.5 w-3.5 animate-pulse" />
                  ) : (
                    <span>{idx + 1}</span>
                  )}
                </span>
                <div className="flex flex-col">
                  <span
                    className={cn(
                      'text-xs font-medium leading-none whitespace-nowrap',
                      isCurrent && 'text-accent font-semibold',
                      isComplete && 'text-foreground',
                      isRejected && 'text-danger font-semibold',
                      step.status === 'upcoming' && 'text-muted-foreground',
                    )}
                  >
                    {step.label}
                  </span>
                  {step.date && (
                    <span className="text-2xs text-muted-foreground mt-1 whitespace-nowrap">{step.date}</span>
                  )}
                </div>
              </div>

              {!isLast && (
                <div
                  className={cn(
                    'hidden sm:block h-0.5 flex-1 ml-4 rounded-full transition-colors',
                    isComplete ? 'bg-success/60' : 'bg-border',
                  )}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function VerticalTimeline({
  items,
  className,
}: {
  items: {
    id: string;
    title: React.ReactNode;
    subtitle?: React.ReactNode;
    timestamp?: string;
    icon?: React.ReactNode;
    tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
    content?: React.ReactNode;
  }[];
  className?: string;
}) {
  return (
    <div className={cn('relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border', className)}>
      {items.map((item) => {
        const dotColor = {
          neutral: 'bg-muted-foreground',
          accent: 'bg-accent',
          success: 'bg-success',
          warning: 'bg-warning',
          danger: 'bg-danger',
        }[item.tone ?? 'accent'];

        return (
          <div key={item.id} className="relative group">
            <span
              className={cn(
                'absolute -left-6 top-1 h-2.5 w-2.5 rounded-full ring-4 ring-card',
                dotColor,
              )}
              aria-hidden="true"
            />
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <div className="text-xs font-semibold text-foreground">{item.title}</div>
              {item.timestamp && (
                <span className="text-2xs text-muted-foreground tabular-nums">{item.timestamp}</span>
              )}
            </div>
            {item.subtitle && <div className="mt-0.5 text-xs text-muted-foreground">{item.subtitle}</div>}
            {item.content && <div className="mt-2 text-xs text-foreground/80">{item.content}</div>}
          </div>
        );
      })}
    </div>
  );
}
