import { formatCurrency } from "@/lib/utils/format";
import { CartItem } from "@/lib/stores/cart.store";

interface CartSummaryProps {
  items: CartItem[];
  totalItems: number;
  totalPrice: number;
  className?: string;
}

export function CartSummary({
  items,
  totalItems,
  totalPrice,
  className = "",
}: CartSummaryProps) {
  return (
    <div className={`bg-white rounded-2xl shadow-lg p-4 sm:p-6 ${className}`}>
      <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4 sm:mb-6">
        Ringkasan Pesanan
      </h2>

      <div className="space-y-3 sm:space-y-4 mb-4 sm:mb-6">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex justify-between items-center py-2 sm:py-3 border-b border-gray-100 last:border-b-0"
          >
            <div className="flex-1 min-w-0 pr-4">
              <div className="font-semibold text-gray-900 text-sm sm:text-base truncate">
                {item.name}
              </div>
              <div className="text-xs sm:text-sm text-gray-600">
                x{item.quantity}
              </div>
              {item.note && (
                <div className="text-xs text-gray-500 mt-1 italic truncate">
                  Note: {item.note}
                </div>
              )}
            </div>
            <div className="text-[#c17f54] font-bold text-sm sm:text-base whitespace-nowrap">
              {formatCurrency(parseFloat(item.price) * item.quantity)}
            </div>
          </div>
        ))}
      </div>

      {/* Total */}
      <div className="border-t border-gray-200 pt-3 sm:pt-4 space-y-2">
        <div className="flex justify-between items-center text-sm sm:text-base">
          <span className="text-gray-600">Total Item</span>
          <span className="font-semibold text-gray-900">{totalItems} item</span>
        </div>
        <div className="flex justify-between items-center text-lg sm:text-xl font-bold text-[#c17f54]">
          <span>Total Harga</span>
          <span>{formatCurrency(totalPrice)}</span>
        </div>
      </div>
    </div>
  );
}
