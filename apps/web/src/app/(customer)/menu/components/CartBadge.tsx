"use client";

import { useEffect, useState } from "react";
import { ShoppingCart } from "lucide-react";
import { useCartStore } from "@/lib/stores/cart.store";
import { CartModal } from "./CartModal";

export function CartBadge() {
  const getTotalItems = useCartStore((s) => s.getTotalItems);
  const [itemCount, setItemCount] = useState(0);
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    setItemCount(getTotalItems());

    const unsubscribe = useCartStore.subscribe((state) => {
      setItemCount(state.items.reduce((sum, item) => sum + item.quantity, 0));
    });

    return unsubscribe;
  }, [getTotalItems]);

  return (
    <>
      <button
        onClick={() => setIsCartOpen(true)} // Open modal instead of navigate
        className="relative p-3 rounded-full bg-zinc-900 text-white hover:bg-zinc-800 transition-colors"
      >
        <ShoppingCart className="h-6 w-6" />

        {itemCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center animate-in zoom-in duration-200">
            {itemCount > 99 ? "99+" : itemCount}
          </span>
        )}
      </button>

      {/* Cart Modal */}
      <CartModal isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </>
  );
}
