"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Poppins } from "next/font/google";
import Image from "next/image";
import {
  Clock,
  CheckCircle2,
  Loader2,
  ChefHat,
  UtensilsCrossed,
  X,
  Home,
} from "lucide-react";
import { useOrderById } from "@/lib/hooks/useOrder";
import { useOrderStore } from "@/lib/stores/order.store";
import { useCartStore } from "@/lib/stores/cart.store"; // NEW
import { useOrderTrackingSocket } from "@/lib/hooks/socket/useCustomerOrderSocket";
import { OrderStatus } from "@wulfcafe/shared";
import { OrderStatusCard } from "./components/OrderStatusCard";
import { OrderProgressTimeline } from "./components/OrderProgressTimeline";
import { OrderItemsList } from "./components/OrderItemsList";

const poppins = Poppins({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

const statusSteps: { key: OrderStatus; label: string; description: string }[] =
  [
    {
      key: OrderStatus.PREPARING,
      label: "Preparing",
      description: "Pesanan sedang dibuat oleh dapur",
    },
    {
      key: OrderStatus.READY,
      label: "Ready",
      description: "Pesanan sudah siap untuk diantar",
    },
    {
      key: OrderStatus.SERVED,
      label: "served",
      description: "Pesanan telah sampai ke meja Anda",
    },
  ];

const statusConfig: Record<
  OrderStatus,
  {
    icon: any;
    label: string;
    iconColor: string;
    iconBg: string;
    description: string;
  }
> = {
  PENDING: {
    icon: Clock,
    label: "Menunggu Pembayaran",
    iconColor: "text-yellow-600",
    iconBg: "bg-yellow-50",
    description: "Silakan selesaikan pembayaran",
  },
  PENDING_ARRIVAL: {
    icon: Clock,
    label: "Menunggu Kedatangan",
    iconColor: "text-blue-600",
    iconBg: "bg-blue-50",
    description: "Menunggu Anda tiba di cafe",
  },
  PREPARING: {
    icon: ChefHat,
    label: "Sedang Diproses",
    iconColor: "text-orange-600",
    iconBg: "bg-orange-50",
    description: "Pesanan Anda sedang disiapkan",
  },
  READY: {
    icon: UtensilsCrossed,
    label: "Siap Disajikan",
    iconColor: "text-green-600",
    iconBg: "bg-green-50",
    description: "Pesanan siap untuk disajikan",
  },
  SERVED: {
    icon: CheckCircle2,
    label: "Sudah Disajikan",
    iconColor: "text-green-600",
    iconBg: "bg-green-50",
    description: "Selamat menikmati!",
  },
  COMPLETED: {
    icon: CheckCircle2,
    label: "Pesanan Selesai",
    iconColor: "text-green-600",
    iconBg: "bg-green-50",
    description: "Terima kasih atas kunjungan Anda",
  },
  CANCELED: {
    icon: X,
    label: "Dibatalkan",
    iconColor: "text-red-600",
    iconBg: "bg-red-50",
    description: "Pesanan telah dibatalkan",
  },
};

export default function OrderTrackingPage() {
  const router = useRouter();
  const params = useParams();
  const orderId = Number(params.id);

  const [localStatus, setLocalStatus] = useState<OrderStatus | null>(null);

  const { data: order, isLoading } = useOrderById(orderId, !!orderId);
  const updateOrderStatus = useOrderStore((state) => state.updateOrderStatus);

  // NEW: Get guestSessionId from cart store
  const sessionId = useCartStore((s) => s.sessionId);

  const tableIds = order?.tableIds || [];

  // UPDATED: Pass guestSessionId to socket hook
  const { isConnected } = useOrderTrackingSocket({
    orderId,
    tableIds,
    guestSessionId: sessionId, // CRITICAL for filtering
    onStatusChanged: (status) => {
      console.log("Status changed to:", status);
      setLocalStatus(status);
      updateOrderStatus(status);
    },
    onOrderReady: () => {
      console.log("Order is ready!");
      setLocalStatus(OrderStatus.READY);
    },
    enableToast: true,
  });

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
            Pesanan tidak ditemukan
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

  const currentStatus = localStatus || order.status;
  const statusInfo = statusConfig[currentStatus] || statusConfig.PENDING;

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
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900">
              Cafe
            </h1>
          </div>
        </header>

        <div className="px-4 sm:px-6">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 text-center mb-6 sm:mb-8">
            Lacak Pesanan
          </h1>

          <div className="space-y-6">
            {/* Status Card */}
            <OrderStatusCard
              icon={statusInfo.icon}
              iconBg={statusInfo.iconBg}
              iconColor={statusInfo.iconColor}
              label={statusInfo.label}
              description={statusInfo.description}
              orderId={order.id}
            />

            {/* Progress Timeline */}
            {currentStatus !== "CANCELED" && currentStatus !== "PENDING" && (
              <OrderProgressTimeline
                currentStatus={currentStatus}
                steps={statusSteps}
              />
            )}

            {/* Order Details */}
            <OrderItemsList
              items={(order.orderItems || []).map((item) => ({
                ...item,
                totalPrice: item.totalPrice.toString(),
              }))}
              totalAmount={order.totalAmount.toString()}
              customerName={order.customerName}
              tableIds={order.tableIds}
              createdAt={order.createdAt}
              orderNotes={order.notes}
            />

            {/* Action Buttons */}
            <div className="flex flex-col gap-3 mt-6">
              {currentStatus === "PENDING" && (
                <button
                  onClick={() =>
                    router.push(`/payment/select?orderId=${orderId}`)
                  }
                  className="w-full bg-[#c17f54] text-white font-semibold py-3 sm:py-4 rounded-xl hover:bg-[#b57049] transition-colors"
                >
                  Lanjutkan Pembayaran
                </button>
              )}

              {currentStatus === "COMPLETED" && (
                <button
                  onClick={() => router.push("/menu")}
                  className="w-full bg-[#c17f54] text-white font-semibold py-3 sm:py-4 rounded-xl hover:bg-[#b57049] transition-colors"
                >
                  Pesan Lagi
                </button>
              )}

              <button
                onClick={() => router.push("/menu")}
                className="w-full bg-white border-2 border-[#c17f54] text-[#c17f54] hover:bg-[#fff8f3] font-semibold py-3 sm:py-4 rounded-xl transition-all flex items-center justify-center gap-2"
              >
                <Home className="w-4 h-4 sm:w-5 sm:h-5" />
                Kembali ke Menu
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
