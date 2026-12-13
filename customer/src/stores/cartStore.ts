import { create } from 'zustand';

export interface CartItem {
  id: string;
  kind: 'test' | 'package';
  slug: string;
  name: string;
  labId: string;
  labName: string;
  pricePaise: number;
  mrpPaise: number;
  fastingRequired: boolean;
  preparation: string;
  memberCount: 1 | 2;
  patientId: string;
}

interface CartState {
  items: CartItem[];
  couponCode: string | null;
  addItem: (item: Omit<CartItem, 'patientId' | 'memberCount'> & { memberCount?: 1 | 2 }, patientId?: string) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  applyCoupon: (code: string | null) => void;
}

export const useCartStore = create<CartState>((set) => ({
  items: [],
  couponCode: null,
  addItem: (item, patientId = 'pat-1') =>
    set((state) => {
      if (state.items.some((existing) => existing.id === item.id)) {
        return state;
      }
      return {
        items: [...state.items, { ...item, memberCount: item.memberCount ?? 1, patientId }],
      };
    }),
  removeItem: (id) =>
    set((state) => ({
      items: state.items.filter((item) => item.id !== id),
    })),
  clearCart: () => set({ items: [], couponCode: null }),
  applyCoupon: (couponCode) => set({ couponCode }),
}));
