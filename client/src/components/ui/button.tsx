import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';

const variants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-sm font-medium transition-all duration-150 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 disabled:active:scale-100',
  {
    variants: {
      variant: {
        primary:
          'bg-accent text-accent-foreground shadow-subtle hover:bg-accent-hover hover:shadow',
        secondary:
          'border border-border bg-card text-foreground shadow-subtle hover:bg-muted hover:border-border/80',
        outline:
          'border border-border bg-transparent text-foreground hover:bg-muted/80 hover:text-foreground',
        ghost:
          'bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
        danger:
          'bg-danger text-white shadow-subtle hover:bg-danger/90 hover:shadow',
        dangerOutline:
          'border border-danger/40 bg-transparent text-danger hover:bg-danger-soft hover:border-danger',
        subtle:
          'bg-accent-soft text-accent hover:bg-accent-soft/80',
        link:
          'text-accent underline-offset-4 hover:underline p-0 h-auto font-normal',
      },
      size: {
        xs: 'h-7 px-2 text-xs rounded',
        sm: 'h-8 px-2.5 text-xs',
        md: 'h-9 px-3.5 text-sm',
        lg: 'h-10 px-4 text-base rounded-lg',
        icon: 'h-8 w-8 p-0',
        iconSm: 'h-7 w-7 p-0',
        iconLg: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof variants> {
  asChild?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, loading, icon, children, disabled, ...p }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(variants({ variant, size }), className)}
        disabled={disabled || loading}
        {...(asChild ? {} : { type: p.type ?? 'button' })}
        {...p}
      >
        {asChild ? (
          children
        ) : (
          <>
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : icon ? (
              <span className="shrink-0">{icon}</span>
            ) : null}
            {children}
          </>
        )}
      </Comp>
    );
  },
);
Button.displayName = 'Button';
