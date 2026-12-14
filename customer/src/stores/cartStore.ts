import { create } from 'zustand';
import type { MemberPricingTier } from '../types/marketplace';

export interface CartItem {
  id: string;
  itemKey: string;
  kind: 'test' | 'package';
  slug: string;
  name: string;
  labId: string;
  labName: string;
  pricePaise: number;
  mrpPaise: number;
  fastingRequired: boolean;
  preparation: string;
  memberCount: 1 | 2 | 3 | 4;
  maxMembers?: number;
  twoMemberPricePaise?: number;
  memberPricingTiers?: MemberPricingTier[];
  patientId: string;
  assignedPatientIds: string[];
  collectionMethod: 'HOME' | 'LAB_VISIT';
  city?: string;
  pincode?: string;
}

interface CartState {
  items: CartItem[];
  couponCode: string | null;
  lastAddedItem: CartItem | null;
  addItem: (
    item: Omit<
      CartItem,
      'patientId' | 'memberCount' | 'itemKey' | 'assignedPatientIds' | 'collectionMethod'
    > & {
      memberCount?: 1 | 2 | 3 | 4;
      collectionMethod?: 'HOME' | 'LAB_VISIT';
    },
    patientId?: string,
  ) => void;
  updateItemMemberCount: (id: string, memberCount: 1 | 2 | 3 | 4) => void;
  updateItemPatients: (id: string, assignedPatientIds: string[]) => void;
  updateItemCollectionMethod: (id: string, method: 'HOME' | 'LAB_VISIT') => void;
  removeItem: (id: string) => void;
  replaceAllFromServer: (items: CartItem[], couponCode?: string | null) => void;
  clearLastAdded: () => void;
  clearCart: () => void;
  applyCoupon: (code: string | null) => void;
}

const GUEST_CART_KEY = 'pathline_guest_cart_v2';

function loadGuestCart(): { items: CartItem[]; couponCode: string | null } {
  if (typeof window === 'undefined') return { items: [], couponCode: null };
  try {
    const raw = window.localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return { items: [], couponCode: null };
    const parsed = JSON.parse(raw) as { items?: CartItem[]; couponCode?: string | null };
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      couponCode: parsed.couponCode ?? null,
    };
  } catch {
    return { items: [], couponCode: null };
  }
}

function persistGuestCart(items: CartItem[], couponCode: string | null) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify({ items, couponCode }));
  } catch {
    // Ignore storage quota / privacy restrictions cleanly
  }
}

const initial = loadGuestCart();

export const useCartStore = create<CartState>((set) => ({
  items: initial.items,
  couponCode: initial.couponCode,
  lastAddedItem: null,
  addItem: (item, patientId = 'pat-1') =>
    set((state) => {
      const itemKey = `${item.kind === 'package' ? 'PACKAGE' : 'TEST'}:${item.id}`;
      const memberCount = (item.memberCount ?? 1) as 1 | 2 | 3 | 4;
      const built: CartItem = {
        ...item,
        itemKey,
        memberCount,
        patientId,
        assignedPatientIds: [],
        collectionMethod: item.collectionMethod ?? 'HOME',
      };
      const existingIdx = state.items.findIndex(
        (existing) => existing.id === item.id || existing.itemKey === itemKey,
      );
      const nextItems =
        existingIdx >= 0
          ? state.items.map((x, idx) => (idx === existingIdx ? { ...x, memberCount } : x))
          : [...state.items, built];
      persistGuestCart(nextItems, state.couponCode);
      return {
        items: nextItems,
        lastAddedItem: built,
      };
    }),
  updateItemMemberCount: (id, memberCount) =>
    set((state) => {
      const nextItems = state.items.map((item) =>
        item.id === id || item.itemKey === id
          ? {
              ...item,
              memberCount,
              assignedPatientIds: item.assignedPatientIds.slice(0, memberCount),
            }
          : item,
      );
      persistGuestCart(nextItems, state.couponCode);
      return { items: nextItems };
    }),
  updateItemPatients: (id, assignedPatientIds) =>
    set((state) => {
      const nextItems = state.items.map((item) =>
        item.id === id || item.itemKey === id ? { ...item, assignedPatientIds } : item,
      );
      persistGuestCart(nextItems, state.couponCode);
      return { items: nextItems };
    }),
  updateItemCollectionMethod: (id, collectionMethod) =>
    set((state) => {
      const nextItems = state.items.map((item) =>
        item.id === id || item.itemKey === id ? { ...item, collectionMethod } : item,
      );
      persistGuestCart(nextItems, state.couponCode);
      return { items: nextItems };
    }),
  removeItem: (id) =>
    set((state) => {
      const nextItems = state.items.filter((item) => item.id !== id && item.itemKey !== id);
      persistGuestCart(nextItems, state.couponCode);
      return { items: nextItems };
    }),
  replaceAllFromServer: (items, couponCode) => {
    persistGuestCart(items, couponCode ?? null);
    set({ items, couponCode: couponCode ?? null });
  },
  clearLastAdded: () => set({ lastAddedItem: null }),
  clearCart: () => {
    persistGuestCart([], null);
    set({ items: [], couponCode: null, lastAddedItem: null });
  },
  applyCoupon: (couponCode) =>
    set((state) => {
      persistGuestCart(state.items, couponCode);
      return { couponCode };
    }),
}));
