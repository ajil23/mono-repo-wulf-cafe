import { create, StateCreator } from "zustand";
import { persist, PersistOptions } from "zustand/middleware";
import type { MenuItem } from "@wulfcafe/shared";

export interface CartItem {
  id: number;
  name: string;
  price: string;
  quantity: number;
  note?: string;
  image3dUrl?: string;
}

interface CartStore {
  items: CartItem[];
  tableIds: number[];
  qrCodeString: string | null;
  sessionId: string | null;
  customerName: string | null;

  // Actions
  addItem: (item: MenuItem, quantity?: number) => void;
  removeItem: (itemId: number) => void;
  updateQuantity: (itemId: number, quantity: number) => void;
  updateNote: (itemId: number, note: string) => void;
  clearCart: () => void;
  clearSession: () => void;
  setTableInfo: (
    tableIds: number[],
    qrCodeString: string,
    sessionId: string
  ) => void;
  setCustomerName: (name: string) => void;

  // Computed
  getTotalItems: () => number;
  getTotalPrice: () => number;
  getItem: (itemId: number) => CartItem | undefined;
}

type MyPersist = (
  config: StateCreator<CartStore>,
  options: PersistOptions<CartStore>
) => StateCreator<CartStore>;

export const useCartStore = create<CartStore>()(
  (persist as MyPersist)(
    (set, get) => ({
      items: [],
      tableIds: [],
      qrCodeString: null,
      sessionId: null,
      customerName: null,

      addItem: (item, quantity = 1) => {
        set((state) => {
          const existingItem = state.items.find((i) => i.id === item.id);

          if (existingItem) {
            return {
              items: state.items.map((i) =>
                i.id === item.id ? { ...i, quantity: i.quantity + quantity } : i
              ),
            };
          }

          const newItem: CartItem = {
            id: item.id,
            name: item.name,
            price: item.price.toString(),
            quantity,
            image3dUrl: item.image3dUrl,
          };

          return { items: [...state.items, newItem] };
        });
      },

      removeItem: (itemId) => {
        set((state) => ({
          items: state.items.filter((item) => item.id !== itemId),
        }));
      },

      updateQuantity: (itemId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(itemId);
          return;
        }

        set((state) => ({
          items: state.items.map((item) =>
            item.id === itemId ? { ...item, quantity } : item
          ),
        }));
      },

      updateNote: (itemId, note) => {
        set((state) => ({
          items: state.items.map((item) =>
            item.id === itemId ? { ...item, note } : item
          ),
        }));
      },

      clearCart: () => {
        set({ items: [] });
      },

      clearSession: () => {
        // Clear SEMUA: items, tableId, qrCodeString, sessionId, customerName
        // Dipanggil saat staff cleanup table
        set({
          items: [],
          tableIds: [],
          qrCodeString: null,
          sessionId: null,
          customerName: null,
        });
      },

      setTableInfo: (tableIds, qrCodeString, sessionId) => {
        set({ tableIds, qrCodeString, sessionId });
      },

      // ← NEW: Action untuk save customer name
      setCustomerName: (name) => {
        set({ customerName: name.trim() });
      },

      getTotalItems: () => {
        return get().items.reduce((sum, item) => sum + item.quantity, 0);
      },

      getTotalPrice: () => {
        return get().items.reduce(
          (sum, item) => sum + parseFloat(item.price) * item.quantity,
          0
        );
      },

      getItem: (itemId) => {
        return get().items.find((item) => item.id === itemId);
      },
    }),
    {
      name: "wulfcafe-cart",
    }
  )
);
