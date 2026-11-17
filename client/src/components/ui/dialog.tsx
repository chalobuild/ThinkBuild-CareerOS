import * as D from '@radix-ui/react-dialog';
import { AlertCircle, AlertTriangle, Check, HelpCircle, X } from 'lucide-react';
import * as React from 'react';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { Input } from './form';

const sizeMap = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  full: 'max-w-[95vw]',
};

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  size?: keyof typeof sizeMap;
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
  size = 'md',
}: ModalProps) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-foreground/30 backdrop-blur-xs transition-opacity duration-200 animate-in fade-in" />
        <D.Content
          className={cn(
            'fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-modal duration-200 animate-in fade-in zoom-in-95',
            sizeMap[size],
            className,
          )}
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <D.Title className="text-base font-semibold tracking-tight text-foreground">{title}</D.Title>
              {description ? (
                <D.Description className="mt-1 text-xs text-muted-foreground leading-relaxed">
                  {description}
                </D.Description>
              ) : (
                <D.Description className="sr-only">{title}</D.Description>
              )}
            </div>
            <D.Close asChild>
              <Button
                variant="ghost"
                size="iconSm"
                className="rounded-md text-muted-foreground hover:text-foreground -mr-1 -mt-1"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </Button>
            </D.Close>
          </div>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

// ── Enterprise Confirm Dialog (Replaces native window.confirm) ──
export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary' | 'warning';
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  const Icon = tone === 'danger' ? AlertTriangle : tone === 'warning' ? AlertCircle : HelpCircle;
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title} size="sm">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              'grid h-9 w-9 shrink-0 place-items-center rounded-lg border',
              tone === 'danger' && 'bg-danger-soft text-danger border-danger/20',
              tone === 'warning' && 'bg-warning-soft text-warning border-warning/20',
              tone === 'primary' && 'bg-accent-soft text-accent border-accent/20',
            )}
          >
            <Icon className="h-4 w-4" />
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed pt-0.5">{description}</p>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'primary'}
            loading={loading}
            onClick={async () => {
              await onConfirm();
              onOpenChange(false);
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ── Enterprise Prompt Dialog (Replaces native window.prompt) ──
export interface PromptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  label?: string;
  placeholder?: string;
  defaultValue?: string;
  inputType?: 'text' | 'number';
  submitLabel?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary' | 'warning';
  loading?: boolean;
  onSubmit: (value: string) => void | Promise<void>;
}

export function PromptDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  placeholder,
  defaultValue = '',
  inputType = 'text',
  submitLabel = 'Submit',
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'primary',
  loading = false,
  onSubmit,
}: PromptDialogProps) {
  const [val, setVal] = React.useState(defaultValue);

  React.useEffect(() => {
    if (open) setVal(defaultValue);
  }, [open, defaultValue]);

  const effectiveSubmitLabel = confirmLabel ?? submitLabel;
  const submitVariant = tone === 'danger' ? 'danger' : 'primary';

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title} description={description} size="sm">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await onSubmit(val);
          onOpenChange(false);
        }}
        className="space-y-4 pt-1"
      >
        {label && <label className="block text-xs font-medium text-foreground">{label}</label>}
        <Input
          autoFocus
          type={inputType}
          placeholder={placeholder}
          value={val}
          onChange={(e) => setVal(e.target.value)}
        />
        <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
          <Button variant="secondary" type="button" onClick={() => onOpenChange(false)} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button type="submit" variant={submitVariant} loading={loading} disabled={!val.trim()}>
            {effectiveSubmitLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ── Global Dialog Provider / Mount ──
import { useDialogStore } from '@/store/dialog';

export function GlobalDialogContainer() {
  const { confirmState, promptState, closeConfirm, closePrompt } = useDialogStore();

  return (
    <>
      {confirmState && (
        <ConfirmDialog
          open={true}
          onOpenChange={(open) => !open && closeConfirm(false)}
          title={confirmState.title ?? 'Confirmation'}
          description={confirmState.description}
          confirmLabel={confirmState.confirmLabel}
          cancelLabel={confirmState.cancelLabel}
          tone={confirmState.tone}
          onConfirm={() => closeConfirm(true)}
        />
      )}
      {promptState && (
        <PromptDialog
          open={true}
          onOpenChange={(open) => !open && closePrompt(null)}
          title={promptState.title ?? 'Input Required'}
          description={promptState.description}
          label={promptState.label}
          placeholder={promptState.placeholder}
          defaultValue={promptState.defaultValue}
          inputType={promptState.inputType}
          submitLabel={promptState.submitLabel}
          confirmLabel={promptState.confirmLabel}
          cancelLabel={promptState.cancelLabel}
          tone={promptState.tone}
          onSubmit={(val) => closePrompt(val)}
        />
      )}
    </>
  );
}
