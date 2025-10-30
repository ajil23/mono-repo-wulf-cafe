import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Order } from "@wulfcafe/shared";
import type { OrderStatus } from "@wulfcafe/shared";

interface OrderStore {
  currentOrder: Order | null;
  orderStatus: OrderStatus | null;
  paymentReference: string | null;

  // Actions
  setCurrentOrder: (order: Order, paymentRef: string) => void;
  updateOrderStatus: (status: OrderStatus) => void;
  clearOrder: () => void;

  // Getters
  hasActiveOrder: () => boolean;
  isOrderPending: () => boolean;
  isOrderCompleted: () => boolean;
}

export const useOrderStore = create<OrderStore>()(
  persist(
    (set, get) => ({
      currentOrder: null,
      orderStatus: null,
      paymentReference: null,

      setCurrentOrder: (order, paymentRef) => {
        set({
          currentOrder: order,
          orderStatus: order.status,
          paymentReference: paymentRef,
        });
      },

      updateOrderStatus: (status) => {
        set((state) => ({
          orderStatus: status,
          currentOrder: state.currentOrder
            ? { ...state.currentOrder, status }
            : null,
        }));
      },

      clearOrder: () => {
        set({
          currentOrder: null,
          orderStatus: null,
          paymentReference: null,
        });
      },

      hasActiveOrder: () => {
        const { currentOrder } = get();
        return currentOrder !== null;
      },

      isOrderPending: () => {
        const { orderStatus } = get();
        return orderStatus === "PENDING" || orderStatus === "PENDING_ARRIVAL";
      },

      isOrderCompleted: () => {
        const { orderStatus } = get();
        return orderStatus === "COMPLETED" || orderStatus === "SERVED";
      },
    }),
    {
      name: "wulfcafe-order",
    }
  )
);
