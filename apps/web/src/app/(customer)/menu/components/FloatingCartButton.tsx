"use client";

import { useEffect, useState } from "react";
import { ShoppingCart } from "lucide-react";
import { useCartStore } from "@/lib/stores/cart.store";
import { formatCurrency } from "@/lib/utils/format";
import { CartModal } from "./CartModal";

export function FloatingCartButton() {
  const getTotalItems = useCartStore((s) => s.getTotalItems);
  const getTotalPrice = useCartStore((s) => s.getTotalPrice);

  const [itemCount, setItemCount] = useState(0);
  const [totalPrice, setTotalPrice] = useState(0);
  const [isCartOpen, setIsCartOpen] = useState(false); // Add state for modal

  useEffect(() => {
    setItemCount(getTotalItems());
    setTotalPrice(getTotalPrice());

    const unsubscribe = useCartStore.subscribe((state) => {
      const count = state.items.reduce((sum, item) => sum + item.quantity, 0);
      const price = state.items.reduce(
        (sum, item) => sum + parseFloat(item.price) * item.quantity,
        0
      );
      setItemCount(count);
      setTotalPrice(price);
    });

    return unsubscribe;
  }, [getTotalItems, getTotalPrice]);

  if (itemCount === 0) return null;

  return (
    <>
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-zinc-200 shadow-2xl p-4 animate-in slide-in-from-bottom duration-300">
        <button
          onClick={() => setIsCartOpen(true)} // Open modal instead of navigate
          className="w-full bg-zinc-900 hover:bg-zinc-800 text-white font-bold py-4 rounded-xl transition-colors flex items-center justify-between px-6 shadow-lg active:scale-95"
        >
          <div className="flex items-center gap-3">
            <div className="relative">
              <ShoppingCart className="w-6 h-6" />
              <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                {itemCount}
              </span>
            </div>
            <span className="text-sm">Lihat Pesanan</span>
          </div>

          <div className="text-right">
            <div className="text-xs text-zinc-300">{itemCount} item</div>
            <div className="text-lg font-bold">
              {formatCurrency(totalPrice)}
            </div>
          </div>
        </button>
      </div>

      {/* Cart Modal */}
      <CartModal isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </>
  );
}
