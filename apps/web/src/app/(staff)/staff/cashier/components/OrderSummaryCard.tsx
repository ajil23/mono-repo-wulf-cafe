"use client";

import { Table, User, Wallet, CreditCard } from "lucide-react";
import { formatCurrency } from "@/lib/utils/format";
import type { CafeTable } from "@wulfcafe/shared";
import type { CashierCartItem } from "@/lib/stores/cashierOrder.store";

type CashierStep = "tables" | "menu" | "customer" | "payment";
type PaymentMethodType = "CASH" | "GATEWAY";

interface OrderSummaryCardProps {
  currentStep: CashierStep;
  selectedTables: CafeTable[];
  cartItems: CashierCartItem[];
  customerName: string;
  paymentMethod: PaymentMethodType | null;
  totalAmount: number;
  onContinue: () => void;
  onBack?: () => void;
  canProceed: boolean;
  continueLabel?: string;
  isProcessing?: boolean;
}

export default function OrderSummaryCard({
  currentStep,
  selectedTables,
  cartItems,
  customerName,
  paymentMethod,
  totalAmount,
  onContinue,
  onBack,
  canProceed,
  continueLabel,
  isProcessing = false,
}: OrderSummaryCardProps) {
  // Calculate admin fee 1%
  const calculateAdminFee = (amount: number) => {
    return Math.round(amount * 0.01);
  };

  const adminFee =
    paymentMethod === "GATEWAY" ? calculateAdminFee(totalAmount) : 0;
  const finalTotal = totalAmount + adminFee;

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 sticky top-6">
      <h3 className="text-lg font-bold text-gray-900 mb-4">Ringkasan Order</h3>

      {/* Customer Info */}
      {customerName && (
        <div className="mb-4 p-3 bg-blue-50 rounded-lg">
          <div className="flex items-center gap-2 text-blue-800">
            <User className="w-4 h-4" />
            <span className="font-medium text-sm">{customerName}</span>
          </div>
        </div>
      )}

      {/* Tables Info */}
      {selectedTables.length > 0 && (
        <div className="mb-4">
          <h4 className="text-sm font-medium text-gray-700 mb-2">Meja:</h4>
          <div className="flex flex-wrap gap-2">
            {selectedTables.map((table) => (
              <span
                key={table.id}
                className="bg-orange-100 text-orange-800 px-3 py-1 rounded-lg font-medium text-sm"
              >
                {table.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Payment Method */}
      {paymentMethod && (
        <div className="mb-4 p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center gap-2">
            {paymentMethod === "CASH" ? (
              <>
                <Wallet className="w-4 h-4 text-green-600" />
                <span className="font-medium text-sm text-gray-900">Tunai</span>
              </>
            ) : (
              <>
                <CreditCard className="w-4 h-4 text-blue-600" />
                <span className="font-medium text-sm text-gray-900">
                  Payment Gateway (QRIS)
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Items List */}
      {cartItems.length > 0 ? (
        <>
          <div className="space-y-3 max-h-64 overflow-y-auto mb-4">
            {cartItems.map((item) => (
              <div
                key={item.menuItem.id}
                className="flex justify-between items-start"
              >
                <div className="flex-1">
                  <p className="font-medium text-gray-900 text-sm">
                    {item.menuItem.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {item.quantity} x {formatCurrency(item.menuItem.price)}
                  </p>
                  {item.note && (
                    <p className="text-xs text-gray-400 italic">
                      Note: {item.note}
                    </p>
                  )}
                </div>
                <span className="font-semibold text-gray-900 text-sm">
                  {formatCurrency(
                    parseFloat(String(item.menuItem.price)) * item.quantity
                  )}
                </span>
              </div>
            ))}
          </div>

          <div className="border-t border-gray-200 pt-4 mb-6">
            <div className="flex justify-between items-center text-lg font-bold">
              <span className="text-black">Total:</span>
              <span className="text-[#c17f54]">
                {formatCurrency(totalAmount)}
              </span>
            </div>
          </div>
        </>
      ) : (
        <p className="text-gray-500 text-center py-4 text-sm mb-6">
          Belum ada item
        </p>
      )}

      {/* Admin Fee for Gateway - Dynamic 1% */}
      {paymentMethod === "GATEWAY" && (
        <div className="border-t border-gray-200 pt-3 pb-3 space-y-2">
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-600">Subtotal Order:</span>
            <span className="font-medium text-gray-900">
              {formatCurrency(totalAmount)}
            </span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-600">Biaya Admin (1%):</span>
            <span className="font-medium text-gray-900">
              {formatCurrency(adminFee)}
            </span>
          </div>
        </div>
      )}

      {/* Total */}
      <div className="border-t border-gray-200 pt-4 mb-6">
        <div className="flex justify-between items-center mb-2 text-sm sm:text-base">
          <span className="text-gray-600">Total Item</span>
          <span className="font-semibold text-gray-900">
            {cartItems.reduce((sum, item) => sum + item.quantity, 0)} item
          </span>
        </div>
        <div className="flex justify-between items-center text-lg sm:text-xl font-bold text-[#c17f54]">
          <span>
            Total {paymentMethod === "GATEWAY" ? "Pembayaran" : "Harga"}
          </span>
          <span>{formatCurrency(finalTotal)}</span>
        </div>
      </div>

      {/* Navigation Buttons */}
      <div className="space-y-3">
        {onBack && (
          <button
            onClick={onBack}
            disabled={isProcessing}
            className="w-full bg-gray-500 text-white py-3 px-4 rounded-lg hover:bg-gray-600 transition-colors font-medium text-sm disabled:opacity-50"
          >
            Kembali
          </button>
        )}
        <button
          onClick={onContinue}
          disabled={!canProceed || isProcessing}
          className="w-full bg-[#c17f54] text-white py-3 px-4 rounded-lg hover:bg-[#b57049] transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed text-sm"
        >
          {isProcessing ? "Memproses..." : continueLabel || "Lanjutkan"}
        </button>
      </div>
    </div>
  );
}
