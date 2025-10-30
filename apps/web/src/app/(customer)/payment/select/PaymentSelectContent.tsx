"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Poppins } from "next/font/google";
import Image from "next/image";
import { CreditCard, Loader2, Clock } from "lucide-react";
import { useOrderById } from "@/lib/hooks/useOrder";
import { useCartStore } from "@/lib/stores/cart.store";
import { useOrderTrackingSocket } from "@/lib/hooks/socket/useCustomerOrderSocket";
import { formatCurrency } from "@/lib/utils/format";
import { toast } from "sonner";
import { PaymentMethodCard } from "../components/PaymentMethodCard";
import { PaymentCountdown } from "@/components/payment/PaymentCountdown";
import { OrderStatus } from "@wulfcafe/shared";

const poppins = Poppins({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

export default function PaymentSelectContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId");

  const [selectedMethod, setSelectedMethod] = useState<"gateway" | null>(null);

  const sessionId = useCartStore((s) => s.sessionId);

  const {
    data: order,
    isLoading,
    error,
  } = useOrderById(Number(orderId), !!orderId);

  useOrderTrackingSocket({
    orderId: Number(orderId),
    tableIds: order?.tableIds || [],
    guestSessionId: sessionId,
    onStatusChanged: (status) => {
      console.log("Payment page - Order status changed:", status);

      if (status === OrderStatus.CANCELED) {
        toast.error("Pesanan dibatalkan", {
          description: "Waktu pembayaran telah habis. Silakan pesan kembali.",
          duration: 5000,
        });

        useCartStore.getState().clearSession();

        setTimeout(() => {
          router.push("/menu");
        }, 2000);
      }
    },
    enableToast: false,
  });

  useEffect(() => {
    if (!orderId) {
      toast.error("Order ID tidak ditemukan");
      router.push("/menu");
    }
  }, [orderId, router]);

  useEffect(() => {
    if (error) {
      toast.error("Gagal memuat informasi pesanan");
    }
  }, [error]);

  useEffect(() => {
    if (order && order.status === OrderStatus.CANCELED) {
      toast.error("Pesanan sudah dibatalkan", {
        description: "Waktu pembayaran telah habis.",
      });
      router.push("/menu");
    }
  }, [order, router]);

  const handleContinue = () => {
    if (!selectedMethod) {
      toast.error("Pilih metode pembayaran terlebih dahulu");
      return;
    }

    router.push(`/payment/gateway?orderId=${orderId}`);
  };

  // Calculate admin fee 1%
  const calculateAdminFee = (amount: number) => {
    return Math.round(amount * 0.01);
  };

  if (isLoading) {
    return (
      <div
        className={`min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center ${poppins.className}`}
      >
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-[#c17f54] mx-auto mb-4" />
          <p className="text-gray-600">Memuat data pesanan...</p>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div
        className={`min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center p-4 ${poppins.className}`}
      >
        <div className="text-center">
          <p className="text-gray-900 mb-4 text-lg font-semibold">
            Order tidak ditemukan
          </p>
          <button
            onClick={() => router.push("/menu")}
            className="bg-[#c17f54] text-white px-6 py-2 rounded-full hover:bg-[#b57049] transition-colors font-semibold"
          >
            Kembali ke Menu
          </button>
        </div>
      </div>
    );
  }

  const orderAmount = Number(order.totalAmount);
  const adminFee = calculateAdminFee(orderAmount);
  const totalWithAdminFee = orderAmount + adminFee;

  return (
    <div
      className={`min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 pb-8 ${poppins.className}`}
    >
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <header className="flex items-center justify-between px-4 sm:px-6 py-4 sm:py-6">
          <div className="flex items-center gap-2 sm:gap-3">
            <Image
              src="/logo/wulflogo.png"
              alt="Wolf Logo"
              width={40}
              height={40}
              className="object-contain w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12"
              priority
            />
            <div>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900">
                Cafe
              </h1>
              <p className="text-xs sm:text-sm text-gray-600">
                Order #{order.id}
              </p>
            </div>
          </div>
        </header>

        <div className="px-4 sm:px-6">
          {/* Payment Countdown Timer - 7 minutes stock reserve */}
          <PaymentCountdown
            createdAt={order.createdAt}
            durationSeconds={420} // 7 minutes
            onExpired={() => {
              toast.error("Waktu pembayaran telah habis", {
                description:
                  "Order telah dibatalkan otomatis. Silakan pesan kembali.",
                duration: 5000,
              });
              useCartStore.getState().clearSession();
              setTimeout(() => {
                router.push("/menu");
              }, 2000);
            }}
            variant="full"
            showWarningAt={120} // Warning at 2 minutes
            showCriticalAt={60} // Critical at 1 minute
          />

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 text-center mb-6 sm:mb-8">
            Pilih Pembayaran
          </h1>

          <div className="grid md:grid-cols-2 gap-6 sm:gap-8">
            {/* Payment Methods */}
            <div className="bg-white rounded-2xl shadow-lg p-4 sm:p-6">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4 sm:mb-6">
                Metode Pembayaran
              </h2>

              <div className="space-y-3 sm:space-y-4 mb-6">
                {/* Gateway */}
                <PaymentMethodCard
                  method="gateway"
                  icon={CreditCard}
                  title="Pembayaran Online"
                  description="Bayar via QRIS (Xendit Payment Gateway)"
                  emoji={<CreditCard className="text-gray-500" />}
                  isSelected={selectedMethod === "gateway"}
                  onClick={() => setSelectedMethod("gateway")}
                />
              </div>

              {/* Info Banner - Simplified */}
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 sm:p-4 mb-4">
                <p className="text-xs sm:text-sm text-gray-600 text-center">
                  💡 Pilih metode pembayaran untuk melanjutkan
                </p>
              </div>

              {/* Admin Fee Info - Dynamic 2% */}
              {selectedMethod === "gateway" && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 sm:p-4 mb-6">
                  <div className="flex items-start gap-2">
                    <CreditCard className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-blue-900 mb-1">
                        Biaya Admin Payment Gateway
                      </p>
                      <p className="text-xs text-blue-700 mb-2">
                        Untuk pembayaran via gateway akan dikenakan biaya admin
                        sebesar <strong>1%</strong> dari total pesanan
                      </p>
                      <div className="mt-2 pt-2 border-t border-blue-200 space-y-1">
                        <div className="flex justify-between text-xs text-blue-700">
                          <span>Subtotal Pesanan:</span>
                          <span className="font-medium">
                            {formatCurrency(orderAmount)}
                          </span>
                        </div>
                        <div className="flex justify-between text-xs text-blue-700">
                          <span>Biaya Admin (1%):</span>
                          <span className="font-medium">
                            {formatCurrency(adminFee)}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm font-bold text-blue-900 pt-1 border-t border-blue-300">
                          <span>Total Pembayaran:</span>
                          <span>{formatCurrency(totalWithAdminFee)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Continue Button */}
              <button
                onClick={handleContinue}
                disabled={!selectedMethod}
                className="w-full bg-[#c17f54] text-white py-3 sm:py-4 rounded-xl font-semibold hover:bg-[#b57049] transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
              >
                Lanjutkan
              </button>
            </div>

            {/* Order Summary */}
            <div className="bg-white rounded-2xl shadow-lg p-4 sm:p-6">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4 sm:mb-6">
                Ringkasan Pesanan
              </h2>

              {/* Customer Info */}
              <div className="mb-4 sm:mb-6 p-3 sm:p-4 bg-gray-50 rounded-xl">
                <h3 className="font-semibold text-gray-900 mb-2 text-sm sm:text-base">
                  Data Pemesan
                </h3>
                <div className="text-xs sm:text-sm text-gray-600 space-y-1">
                  <div>Nama: {order.customerName}</div>
                  {order.notes && (
                    <div className="mt-2 italic">Catatan: {order.notes}</div>
                  )}
                </div>
              </div>

              {/* Order Items */}
              <div className="space-y-3 sm:space-y-4 mb-4 sm:mb-6">
                <h3 className="font-semibold text-gray-900 text-sm sm:text-base">
                  Pesanan
                </h3>
                {order.orderItems?.map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between items-center py-2 sm:py-3 border-b border-gray-100 last:border-b-0"
                  >
                    <div className="flex-1 min-w-0 pr-4">
                      <div className="font-semibold text-gray-900 text-sm sm:text-base truncate">
                        {item.menuItemName}
                      </div>
                      <div className="text-xs sm:text-sm text-gray-600">
                        x{item.qty}
                      </div>
                      {item.note && (
                        <div className="text-xs text-gray-500 mt-1 italic truncate">
                          Note: {item.note}
                        </div>
                      )}
                    </div>
                    <div className="text-[#c17f54] font-bold text-sm sm:text-base whitespace-nowrap">
                      {formatCurrency(Number(item.totalPrice))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Total */}
              <div className="border-t border-gray-200 pt-3 sm:pt-4">
                <div className="flex justify-between items-center mb-2 text-sm sm:text-base">
                  <span className="text-gray-600">Total Item</span>
                  <span className="font-semibold text-gray-900">
                    {order.orderItems?.reduce((sum, item) => sum + item.qty, 0)}{" "}
                    item
                  </span>
                </div>
                <div className="flex justify-between items-center text-lg sm:text-xl font-bold text-[#c17f54]">
                  <span>Total Harga</span>
                  <span>{formatCurrency(orderAmount)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
