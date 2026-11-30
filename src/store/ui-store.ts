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
  showToast: (message: string) => void;
  clearToast: () => void;
};

export const useUiStore = create<UiStore>((set, get) => ({
  quickActionsOpen: false,
  openQuickActions: () => set({ quickActionsOpen: true }),
  closeQuickActions: () => set({ quickActionsOpen: false }),
  toggleQuickActions: () => set({ quickActionsOpen: !get().quickActionsOpen }),
  toast: null,
  showToast: (message) => {
    const id = Date.now();
    set({ toast: { message, id } });
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 2200);
  },
  clearToast: () => set({ toast: null }),
}));
