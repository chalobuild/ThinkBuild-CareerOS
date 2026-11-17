import { create } from 'zustand';

export interface ConfirmOptions {
  title?: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary' | 'warning';
}

export interface PromptOptions {
  title?: string;
  description?: string;
  label?: string;
  placeholder?: string;
  defaultValue?: string;
  inputType?: 'text' | 'number';
  submitLabel?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary' | 'warning';
}

interface DialogState {
  confirmState: (ConfirmOptions & { resolve: (val: boolean) => void }) | null;
  promptState: (PromptOptions & { resolve: (val: string | null) => void }) | null;
  openConfirm: (opts: ConfirmOptions) => Promise<boolean>;
  openPrompt: (opts: PromptOptions) => Promise<string | null>;
  closeConfirm: (val: boolean) => void;
  closePrompt: (val: string | null) => void;
}

export const useDialogStore = create<DialogState>((set) => ({
  confirmState: null,
  promptState: null,
  openConfirm: (opts) =>
    new Promise<boolean>((resolve) => {
      set({ confirmState: { ...opts, resolve } });
    }),
  openPrompt: (opts) =>
    new Promise<string | null>((resolve) => {
      set({ promptState: { ...opts, resolve } });
    }),
  closeConfirm: (val) =>
    set((state) => {
      state.confirmState?.resolve(val);
      return { confirmState: null };
    }),
  closePrompt: (val) =>
    set((state) => {
      state.promptState?.resolve(val);
      return { promptState: null };
    }),
}));

/**
 * Enterprise replacement for window.confirm()
 * Can be called anywhere: `if (await confirmDialog('Are you sure?')) ...`
 */
export const confirmDialog = (opts: ConfirmOptions | string): Promise<boolean> => {
  const options = typeof opts === 'string' ? { title: 'Are you sure?', description: opts } : opts;
  return useDialogStore.getState().openConfirm(options);
};

/**
 * Enterprise replacement for window.prompt()
 * Can be called anywhere: `const res = await promptDialog('Enter amount')`
 */
export const promptDialog = (opts: PromptOptions | string): Promise<string | null> => {
  const options = typeof opts === 'string' ? { title: opts, label: opts } : opts;
  return useDialogStore.getState().openPrompt(options);
};
