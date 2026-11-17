import * as React from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const fieldBase =
  'w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground shadow-subtle placeholder:text-muted-foreground/60 transition-colors focus-visible:border-accent focus-visible:ring-1 focus-visible:ring-accent disabled:cursor-not-allowed disabled:bg-muted/60 disabled:opacity-70';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, error, ...p }, ref) => (
  <input
    ref={ref}
    className={cn(
      fieldBase,
      'h-9',
      error && 'border-danger focus-visible:border-danger focus-visible:ring-danger',
      className,
    )}
    {...p}
  />
));
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, ...p }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        fieldBase,
        'min-h-[96px] py-2 leading-relaxed',
        error && 'border-danger focus-visible:border-danger focus-visible:ring-danger',
        className,
      )}
      {...p}
    />
  ),
);
Textarea.displayName = 'Textarea';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, error, children, ...p }, ref) => (
    <select
      ref={ref}
      className={cn(
        fieldBase,
        'h-9 pr-8 cursor-pointer bg-[radial-gradient(ellipse_at_right,_var(--tw-gradient-stops))]',
        error && 'border-danger focus-visible:border-danger focus-visible:ring-danger',
        className,
      )}
      {...p}
    >
      {children}
    </select>
  ),
);
Select.displayName = 'Select';

export interface SearchInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  onClear?: () => void;
}

export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, value, onClear, onChange, ...p }, ref) => (
    <div className="relative flex items-center w-full">
      <Search className="absolute left-2.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={onChange}
        className={cn(
          fieldBase,
          'h-9 pl-8 pr-8 text-sm',
          className,
        )}
        {...p}
      />
      {value && onClear && (
        <button
          type="button"
          onClick={onClear}
          className="absolute right-2.5 text-muted-foreground hover:text-foreground"
          aria-label="Clear search"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  ),
);
SearchInput.displayName = 'SearchInput';

export function Checkbox({
  checked,
  onChange,
  label,
  description,
  disabled,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <label
      className={cn(
        'flex items-start gap-2.5 cursor-pointer select-none text-sm leading-tight',
        disabled && 'cursor-not-allowed opacity-60',
        className,
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 rounded border-border text-accent focus:ring-accent accent-accent shrink-0"
      />
      <div className="flex flex-col">
        <span className="font-medium text-foreground">{label}</span>
        {description && <span className="text-xs text-muted-foreground mt-0.5 leading-normal">{description}</span>}
      </div>
    </label>
  );
}

/** Label + control + inline error with hint */
export function Field({
  label,
  error,
  hint,
  required,
  children,
  className,
}: {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
        {required && <span className="text-danger">*</span>}
      </span>
      {children}
      {hint && !error && <span className="block text-xs text-muted-foreground leading-normal">{hint}</span>}
      {error && (
        <span role="alert" className="block text-xs font-medium text-danger animate-in fade-in">
          {error}
        </span>
      )}
    </label>
  );
}
