import { create } from 'zustand';

type Toast = {
  message: string;
  id: number;
};

type UiStore = {
  quickActionsOpen: boolean;
  openQuickActions: () => void;
  closeQuickActions: () => void;
  toggleQuickActions: () => void;
  toast: Toast | null;
  showToast: (message: string, durationMs?: number) => void;
  clearToast: () => void;
};

export const useUiStore = create<UiStore>((set, get) => ({
  quickActionsOpen: false,
  openQuickActions: () => set({ quickActionsOpen: true }),
  closeQuickActions: () => set({ quickActionsOpen: false }),
  toggleQuickActions: () => set({ quickActionsOpen: !get().quickActionsOpen }),
  toast: null,
  showToast: (message, durationMs = 2200) => {
    const id = Date.now();
    set({ toast: { message, id } });
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, durationMs);
  },
  clearToast: () => set({ toast: null }),
}));
