import { create } from "zustand";
import type { CafeTable, MenuItem, Order } from "@wulfcafe/shared";

export interface CashierCartItem {
  menuItem: MenuItem;
  quantity: number;
  note?: string;
}

type CashierStep = "tables" | "menu" | "customer" | "payment";
type PaymentMethodType = "CASH" | "GATEWAY";

interface CashierOrderStore {
  // Step tracking
  currentStep: CashierStep;
  setCurrentStep: (step: CashierStep) => void;

  // Selected data
  selectedTables: CafeTable[];
  cartItems: CashierCartItem[];
  customerName: string;
  customerPhone: string;
  notes: string;
  paymentMethod: PaymentMethodType | null;

  // ========================================
  // DEPRECATED: pendingOrder tracking
  // ========================================
  // These fields are kept for backward compatibility but are no longer used
  // in the new flow where payment is handled on a separate page.
  // The URL query params are now the source of truth for order tracking.
  pendingOrder: Order | null;
  paymentReference: string | null;
  pendingOrderCreatedAt: number | null;
  setPendingOrder: (order: Order, paymentRef: string) => void;
  isPendingOrderExpired: () => boolean;
  clearExpiredOrder: () => boolean;
  // ========================================

  // Table actions
  setSelectedTables: (tables: CafeTable[]) => void;
  addTable: (table: CafeTable) => void;
  removeTable: (tableId: number) => void;

  // Cart actions
  addCartItem: (item: MenuItem, quantity?: number) => void;
  removeCartItem: (itemId: number) => void;
  updateCartItemQuantity: (itemId: number, quantity: number) => void;
  updateCartItemNote: (itemId: number, note: string) => void;
  clearCart: () => void;

  // Customer info
  setCustomerInfo: (name: string, phone: string, notes?: string) => void;

  // Payment
  setPaymentMethod: (method: PaymentMethodType) => void;

  // Computed
  getTotalAmount: () => number;
  getTotalItems: () => number;
  canProceedToMenu: () => boolean;
  canProceedToCustomer: () => boolean;
  canProceedToPayment: () => boolean;
  canConfirmOrder: () => boolean;

  // Reset
  reset: () => void;
}

export const useCashierOrderStore = create<CashierOrderStore>((set, get) => ({
  // Initial state
  currentStep: "tables",
  selectedTables: [],
  cartItems: [],
  customerName: "",
  customerPhone: "",
  notes: "",
  paymentMethod: null,
  pendingOrder: null,
  paymentReference: null,
  pendingOrderCreatedAt: null,

  // Step tracking
  setCurrentStep: (step) => set({ currentStep: step }),

  // Table actions
  setSelectedTables: (tables) => set({ selectedTables: tables }),

  addTable: (table) => {
    const { selectedTables } = get();
    if (!selectedTables.find((t) => t.id === table.id)) {
      set({ selectedTables: [...selectedTables, table] });
    }
  },

  removeTable: (tableId) => {
    const { selectedTables } = get();
    set({ selectedTables: selectedTables.filter((t) => t.id !== tableId) });
  },

  // Cart actions
  addCartItem: (item, quantity = 1) => {
    const { cartItems } = get();
    const existingItem = cartItems.find((ci) => ci.menuItem.id === item.id);

    if (existingItem) {
      set({
        cartItems: cartItems.map((ci) =>
          ci.menuItem.id === item.id
            ? { ...ci, quantity: ci.quantity + quantity }
            : ci
        ),
      });
    } else {
      set({
        cartItems: [...cartItems, { menuItem: item, quantity, note: "" }],
      });
    }
  },

  removeCartItem: (itemId) => {
    const { cartItems } = get();
    set({ cartItems: cartItems.filter((ci) => ci.menuItem.id !== itemId) });
  },

  updateCartItemQuantity: (itemId, quantity) => {
    if (quantity <= 0) {
      get().removeCartItem(itemId);
      return;
    }

    const { cartItems } = get();
    set({
      cartItems: cartItems.map((ci) =>
        ci.menuItem.id === itemId ? { ...ci, quantity } : ci
      ),
    });
  },

  updateCartItemNote: (itemId, note) => {
    const { cartItems } = get();
    set({
      cartItems: cartItems.map((ci) =>
        ci.menuItem.id === itemId ? { ...ci, note } : ci
      ),
    });
  },

  clearCart: () => set({ cartItems: [] }),

  // Customer info
  setCustomerInfo: (name, phone, notes = "") =>
    set({ customerName: name, customerPhone: phone, notes }),

  // Payment
  setPaymentMethod: (method) => set({ paymentMethod: method }),

  // ========================================
  // DEPRECATED METHODS (kept for compatibility)
  // ========================================
  setPendingOrder: (order, paymentRef) =>
    set({
      pendingOrder: order,
      paymentReference: paymentRef,
      pendingOrderCreatedAt: Date.now(),
    }),

  isPendingOrderExpired: () => {
    const { pendingOrder, pendingOrderCreatedAt } = get();
    if (!pendingOrder || !pendingOrderCreatedAt) return false;

    const FIVE_MINUTES = 5 * 60 * 1000;
    const elapsed = Date.now() - pendingOrderCreatedAt;
    return elapsed > FIVE_MINUTES;
  },

  clearExpiredOrder: () => {
    const { isPendingOrderExpired } = get();
    if (isPendingOrderExpired()) {
      console.warn("🗑️ Clearing expired pending order");
      set({
        pendingOrder: null,
        paymentReference: null,
        pendingOrderCreatedAt: null,
      });
      return true;
    }
    return false;
  },
  // ========================================

  // Computed
  getTotalAmount: () => {
    const { cartItems } = get();
    return cartItems.reduce(
      (total, item) =>
        total + parseFloat(String(item.menuItem.price)) * item.quantity,
      0
    );
  },

  getTotalItems: () => {
    const { cartItems } = get();
    return cartItems.reduce((total, item) => total + item.quantity, 0);
  },

  canProceedToMenu: () => {
    const { selectedTables } = get();
    return selectedTables.length > 0;
  },

  canProceedToCustomer: () => {
    const { cartItems } = get();
    return cartItems.length > 0;
  },

  canProceedToPayment: () => {
    return get().canProceedToCustomer();
  },

  canConfirmOrder: () => {
    const { paymentMethod, cartItems } = get();
    return paymentMethod !== null && cartItems.length > 0;
  },

  // Reset
  reset: () =>
    set({
      currentStep: "tables",
      selectedTables: [],
      cartItems: [],
      customerName: "",
      customerPhone: "",
      notes: "",
      paymentMethod: null,
      pendingOrder: null,
      paymentReference: null,
      pendingOrderCreatedAt: null,
    }),
}));
