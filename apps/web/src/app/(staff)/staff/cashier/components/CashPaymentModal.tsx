"use client";

import { useState } from "react";
import { X, Wallet, Delete, AlertTriangle } from "lucide-react";
import { formatCurrency } from "@/lib/utils/format";
import { toast } from "sonner";

interface CashPaymentModalProps {
  totalAmount: number;
  onConfirm: (receivedAmount: number, changeAmount: number) => void;
  onCancel: () => void;
  isProcessing?: boolean;
  isCancelling?: boolean;
}

export default function CashPaymentModal({
  totalAmount,
  onConfirm,
  onCancel,
  isProcessing = false,
  isCancelling = false,
}: CashPaymentModalProps) {
  const [receivedAmount, setReceivedAmount] = useState<number>(0);
  const [inputValue, setInputValue] = useState<string>("");
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  const changeAmount = Math.max(0, receivedAmount - totalAmount);
  const isValid = receivedAmount >= totalAmount;

  // Quick amount buttons
  const quickAmounts = [50000, 100000, 200000, 500000];

  const handleNumberClick = (num: string) => {
    const newValue = inputValue + num;
    const newAmount = parseFloat(newValue) || 0;
    setInputValue(newValue);
    setReceivedAmount(newAmount);
  };

  const handleDelete = () => {
    const newValue = inputValue.slice(0, -1);
    const newAmount = parseFloat(newValue) || 0;
    setInputValue(newValue);
    setReceivedAmount(newAmount);
  };

  const handleClear = () => {
    setInputValue("");
    setReceivedAmount(0);
  };

  const handleQuickAmount = (amount: number) => {
    setInputValue(amount.toString());
    setReceivedAmount(amount);
  };

  const handleExactAmount = () => {
    setInputValue(totalAmount.toString());
    setReceivedAmount(totalAmount);
  };

  const handleConfirm = () => {
    if (isValid && !isProcessing) {
      onConfirm(receivedAmount, changeAmount);
    }
  };

  const handleCloseAttempt = () => {
    if (isProcessing || isCancelling) {
      toast.warning("Mohon tunggu proses selesai", { duration: 2000 });
      return;
    }
    setShowCancelConfirm(true);
  };

  const handleCancelConfirmed = () => {
    setShowCancelConfirm(false);
    onCancel();
  };

  return (
    <>
      {/* Main Modal */}
      <div
        className="fixed inset-0 bg-black/50 flex items-start sm:items-center justify-center z-50 p-2 sm:p-4 overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            handleCloseAttempt();
          }
        }}
      >
        <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl my-4 sm:my-0 max-h-[95vh] sm:max-h-[90vh] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-200 flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                <Wallet className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  Pembayaran Tunai
                </h3>
                <p className="text-sm text-gray-500">
                  Total: {formatCurrency(totalAmount)}
                </p>
              </div>
            </div>
            <button
              onClick={handleCloseAttempt}
              disabled={isProcessing || isCancelling}
              className={`text-gray-400 transition-colors ${
                isProcessing || isCancelling
                  ? "cursor-not-allowed opacity-50"
                  : "hover:text-gray-600 hover:bg-gray-100 rounded-lg p-1"
              }`}
              title={
                isProcessing || isCancelling ? "Tunggu proses selesai" : "Tutup"
              }
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Warning Box */}
          <div className="px-4 sm:px-6 py-3 bg-amber-50 border-b border-amber-200 flex-shrink-0">
            <p className="text-xs sm:text-sm text-amber-800">
              <span className="font-semibold">⚠️ Perhatian:</span> Order sudah
              dibuat. Selesaikan pembayaran atau batalkan order.
            </p>
          </div>

          {/* Scrollable Content */}
          <div className="overflow-y-auto flex-1">
            <div className="p-4 sm:p-6 space-y-4">
              {/* Received Amount Display */}
              <div className="bg-gray-50 rounded-xl p-4 border-2 border-gray-200">
                <label className="text-sm font-medium text-gray-600 block mb-2">
                  Uang Diterima
                </label>
                <div className="text-2xl sm:text-3xl font-bold text-gray-900">
                  {receivedAmount > 0 ? formatCurrency(receivedAmount) : "Rp 0"}
                </div>
              </div>

              {/* Change Amount Display */}
              <div
                className={`rounded-xl p-4 border-2 transition-all ${
                  isValid
                    ? "bg-green-50 border-green-200"
                    : "bg-red-50 border-red-200"
                }`}
              >
                <label className="text-sm font-medium text-gray-600 block mb-2">
                  Kembalian
                </label>
                <div
                  className={`text-xl sm:text-2xl font-bold ${
                    isValid ? "text-green-600" : "text-red-600"
                  }`}
                >
                  {formatCurrency(changeAmount)}
                </div>
                {!isValid && receivedAmount > 0 && (
                  <p className="text-xs text-red-600 mt-1">
                    Uang kurang {formatCurrency(totalAmount - receivedAmount)}
                  </p>
                )}
              </div>

              {/* Quick Amount Buttons */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-600 block">
                  Nominal Cepat
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={handleExactAmount}
                    disabled={isProcessing || isCancelling}
                    className="px-3 py-2 bg-blue-100 text-blue-700 rounded-lg font-medium text-sm hover:bg-blue-200 transition-colors disabled:opacity-50"
                  >
                    Pas
                  </button>
                  {quickAmounts.map((amount) => (
                    <button
                      key={amount}
                      onClick={() => handleQuickAmount(amount)}
                      disabled={isProcessing || isCancelling}
                      className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium text-sm hover:bg-gray-200 transition-colors disabled:opacity-50"
                    >
                      {amount / 1000}k
                    </button>
                  ))}
                </div>
              </div>

              {/* Numpad */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  "1",
                  "2",
                  "3",
                  "4",
                  "5",
                  "6",
                  "7",
                  "8",
                  "9",
                  "000",
                  "0",
                  "←",
                ].map((key) => (
                  <button
                    key={key}
                    onClick={() => {
                      if (key === "←") handleDelete();
                      else handleNumberClick(key);
                    }}
                    disabled={isProcessing || isCancelling}
                    className={`h-12 sm:h-14 rounded-lg font-semibold text-lg transition-all disabled:opacity-50 ${
                      key === "←"
                        ? "bg-red-100 text-red-600 hover:bg-red-200"
                        : "bg-gray-100 text-gray-900 hover:bg-gray-200 active:scale-95"
                    }`}
                  >
                    {key === "←" ? <Delete className="w-5 h-5 mx-auto" /> : key}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-4 sm:p-6 border-t border-gray-200 flex gap-3 bg-gray-50 flex-shrink-0">
            <button
              onClick={handleCloseAttempt}
              disabled={isProcessing || isCancelling}
              className="flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium disabled:opacity-50"
            >
              {isCancelling ? "Membatalkan..." : "Batal"}
            </button>
            <button
              onClick={handleConfirm}
              disabled={!isValid || isProcessing || isCancelling}
              className="flex-1 px-4 py-3 bg-[#c17f54] text-white rounded-lg hover:bg-[#b57049] transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isProcessing ? (
                <span className="flex items-center justify-center gap-2">
                  <svg
                    className="animate-spin h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  Memproses...
                </span>
              ) : (
                "Konfirmasi"
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Cancel Confirmation Dialog */}
      {showCancelConfirm && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-start gap-4 mb-4">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-gray-900 mb-2">
                  Batalkan Order?
                </h3>
                <p className="text-sm text-gray-600">
                  Order sudah dibuat di sistem. Membatalkan akan mengembalikan
                  stock dan menghapus order ini.
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowCancelConfirm(false)}
                disabled={isCancelling}
                className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium disabled:opacity-50"
              >
                Kembali
              </button>
              <button
                onClick={handleCancelConfirmed}
                disabled={isCancelling}
                className="flex-1 px-4 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium disabled:opacity-50"
              >
                {isCancelling ? "Membatalkan..." : "Ya, Batalkan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
