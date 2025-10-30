import { Clock, User, MapPin } from "lucide-react";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";

interface OrderItem {
  id: number;
  menuItemId: number;
  menuItemName: string;
  qty: number;
  totalPrice: string;
  note?: string;
}

interface OrderItemsListProps {
  items: OrderItem[];
  totalAmount: string;
  customerName?: string | null;
  tableIds?: number[];
  createdAt: string;
  orderNotes?: string | null;
}

export function OrderItemsList({
  items,
  totalAmount,
  customerName,
  tableIds = [],
  createdAt,
  orderNotes,
}: OrderItemsListProps) {
  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Order Items */}
      <div className="bg-white rounded-2xl shadow-lg p-4 sm:p-6">
        <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-4">
          Detail Pesanan
        </h3>
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex justify-between items-center py-2 sm:py-3 border-b border-gray-100 last:border-b-0"
            >
              <div className="flex-1 min-w-0 pr-4">
                <span className="text-sm sm:text-base text-gray-900 font-medium">
                  {item.menuItemName}
                </span>
                <span className="text-xs sm:text-sm text-gray-600 ml-2">
                  x{item.qty}
                </span>
                {item.note && (
                  <div className="text-xs text-gray-500 mt-1 italic truncate">
                    "{item.note}"
                  </div>
                )}
              </div>
              <span className="font-medium text-sm sm:text-base text-gray-900 whitespace-nowrap">
                {formatCurrency(Number(item.totalPrice))}
              </span>
            </div>
          ))}
        </div>
        <div className="border-t border-gray-300 mt-4 pt-4 flex justify-between items-center">
          <span className="font-bold text-base sm:text-lg text-gray-900">
            Total
          </span>
          <span className="font-bold text-lg sm:text-xl text-[#c17f54]">
            {formatCurrency(Number(totalAmount))}
          </span>
        </div>
      </div>

      {/* Order Info */}
      <div className="bg-white rounded-2xl shadow-lg p-4 sm:p-6">
        <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-4">
          Informasi Pesanan
        </h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 sm:gap-3">
              <Clock className="w-4 h-4 text-gray-500" />
              <span className="text-sm sm:text-base text-gray-600">
                Waktu Pemesanan
              </span>
            </div>
            <p className="font-medium text-sm sm:text-base text-gray-900 text-right">
              {formatDateTime(createdAt)}
            </p>
          </div>

          {customerName && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 sm:gap-3">
                <User className="w-4 h-4 text-gray-500" />
                <span className="text-sm sm:text-base text-gray-600">
                  Nama Pemesan
                </span>
              </div>
              <p className="font-medium text-sm sm:text-base text-gray-900">
                {customerName}
              </p>
            </div>
          )}

          {tableIds.length > 0 && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 sm:gap-3">
                <MapPin className="w-4 h-4 text-gray-500" />
                <span className="text-sm sm:text-base text-gray-600">
                  Nomor Meja
                </span>
              </div>
              <p className="font-medium text-sm sm:text-base text-gray-900">
                Meja #{tableIds.join(", ")}
              </p>
            </div>
          )}

          {orderNotes && (
            <div className="flex items-start gap-2 sm:gap-3 mt-2 border-t border-gray-100 pt-3">
              <Clock className="w-4 h-4 text-gray-500 mt-0.5" />
              <div>
                <span className="text-sm sm:text-base text-gray-600 font-medium block">
                  Catatan Pesanan
                </span>
                <p className="text-xs sm:text-sm text-gray-500 italic mt-1">
                  "{orderNotes}"
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
