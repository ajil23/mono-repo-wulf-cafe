"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, AlertCircle, ArrowLeft } from "lucide-react";
import { toast } from "sonner";

// Hooks
import { useOrderByIdForStaff, useCancelOrder } from "@/lib/hooks/useOrder";
import {
  useProcessCashPayment,
  useInitiateGatewayPayment,
} from "@/lib/hooks/usePayment";
import { useStaffStore } from "@/lib/stores/staff.store";
import { useCashierOrderStore } from "@/lib/stores/cashierOrder.store";
import { useCashierSocket } from "@/lib/hooks/socket/useCashierSocket";

// Components
import CashPaymentModal from "../../components/CashPaymentModal";

type PaymentMethod = "CASH" | "GATEWAY";

export default function PaymentProcessPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const staff = useStaffStore((s) => s.user);
  const resetCashierStore = useCashierOrderStore((s) => s.reset);

  // Get params from URL
  const orderIdParam = searchParams.get("orderId");
  const paymentRefParam = searchParams.get("ref");
  const methodParam = searchParams.get("method") as PaymentMethod;

  const orderId = orderIdParam ? parseInt(orderIdParam) : 0;
  const paymentMethod = methodParam || null;

  // Local state
  const [showCashModal, setShowCashModal] = useState(false);
  const [isProcessingGateway, setIsProcessingGateway] = useState(false);
  const [hasProcessed, setHasProcessed] = useState(false);

  // Fetch order using staff hook
  const {
    data: order,
    isLoading,
    error,
  } = useOrderByIdForStaff(orderId, !!orderId && orderId > 0);

  // Mutations
  const processCashMutation = useProcessCashPayment();
  const initiateGatewayMutation = useInitiateGatewayPayment();
  const cancelOrderMutation = useCancelOrder();

  // Socket - Listen for order cancellation
  useCashierSocket({
    enableToast: false, // We'll handle toast manually
    onOrderCancelled: (data) => {
      // Check if cancelled order is the one being processed
      if (data.orderId === orderId) {
        console.log("🚫 Order cancelled (auto-release or manual):", data);

        toast.warning("Order dibatalkan", {
          description: "Order telah dibatalkan oleh sistem atau staff",
          duration: 4000,
        });

        // Reset and redirect
        resetCashierStore();
        setTimeout(() => {
          router.push("/staff/cashier");
        }, 1500);
      }
    },
  });

  // Gateway payment handler (defined before useEffect)
  const handleGatewayPayment = async () => {
    if (!order || isProcessingGateway) return;

    setIsProcessingGateway(true);

    try {
      const result = await initiateGatewayMutation.mutateAsync({
        orderId: order.id,
        amount: parseFloat(String(order.totalAmount)),
        customerEmail: order.customerPhone
          ? `${order.customerPhone}@wulfcafe.com`
          : undefined,
        customerPhone: order.customerPhone || undefined,
        successUrl: `${window.location.origin}/staff/cashier/payment/success?paymentId=${order.id}`,
        failureUrl: `${window.location.origin}/staff/cashier/payment/failed?paymentId=${order.id}`,
      });

      // Redirect to payment gateway
      if (result.paymentUrl) {
        window.location.href = result.paymentUrl;
      } else {
        throw new Error("Payment URL not received from gateway");
      }
    } catch (error: any) {
      console.error("Gateway payment failed:", error);
      setIsProcessingGateway(false);

      toast.error("Gagal inisiasi pembayaran", {
        description: error.message || "Terjadi kesalahan",
        duration: 4000,
      });
    }
  };

  // Auto-process payment based on method (once order loaded)
  useEffect(() => {
    // Skip if already processed
    if (hasProcessed) return;

    // Wait for order to load
    if (!order || !paymentMethod) return;

    // Validate order status
    if (order.status !== "PENDING") {
      toast.error("Order tidak valid untuk pembayaran", {
        description: `Status order: ${order.status}`,
        duration: 4000,
      });
      setTimeout(() => router.push("/staff/cashier"), 2000);
      return;
    }

    // Mark as processed to prevent re-trigger
    setHasProcessed(true);

    // Process based on method
    if (paymentMethod === "CASH") {
      setShowCashModal(true);
    } else if (paymentMethod === "GATEWAY") {
      handleGatewayPayment();
    }
  }, [order, paymentMethod, hasProcessed]);

  // Cash payment handler
  const handleCashPayment = async (
    receivedAmount: number,
    changeAmount: number
  ) => {
    if (!order) return;

    try {
      await processCashMutation.mutateAsync({
        orderId: order.id,
        amount: parseFloat(String(order.totalAmount)),
        receivedAmount,
        changeAmount,
        cashierStaffId: staff?.id,
      });

      setShowCashModal(false);

      toast.success("Pembayaran berhasil!", {
        description: "Pesanan dikirim ke dapur",
        duration: 3000,
      });

      // Reset cashier store after successful payment
      resetCashierStore();

      setTimeout(() => {
        router.push("/staff/orders");
      }, 2000);
    } catch (error: any) {
      console.error("Cash payment failed:", error);
      toast.error("Pembayaran gagal", {
        description: error.message || "Terjadi kesalahan",
        duration: 4000,
      });
    }
  };

  const handleBackToCashier = () => {
    // Reset store when going back to cashier (user cancelled)
    resetCashierStore();
    router.push("/staff/cashier");
  };

  const handleCancelOrder = async () => {
    if (!order) return;

    try {
      await cancelOrderMutation.mutateAsync({
        orderId: order.id,
        reason: "Payment cancelled by cashier",
      });

      resetCashierStore();
      router.push("/staff/cashier");
    } catch (error) {
      // Error handled by mutation
      console.error("Failed to cancel order:", error);
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 shadow-lg max-w-md w-full text-center">
          <Loader2 className="w-16 h-16 text-[#c17f54] mx-auto mb-4 animate-spin" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">Memuat Order</h2>
          <p className="text-gray-600">Mohon tunggu sebentar...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !order) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 shadow-lg max-w-md w-full text-center">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            Order Tidak Ditemukan
          </h2>
          <p className="text-gray-600 mb-6">
            {error
              ? "Terjadi kesalahan saat memuat order"
              : "Order tidak ditemukan atau sudah tidak valid"}
          </p>
          <button
            onClick={handleBackToCashier}
            className="w-full bg-[#c17f54] text-white py-3 px-4 rounded-lg hover:bg-[#b57049] transition-colors font-medium flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-5 h-5" />
            Kembali ke Kasir
          </button>
        </div>
      </div>
    );
  }

  // Gateway processing state
  if (isProcessingGateway) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 shadow-lg max-w-md w-full text-center">
          <Loader2 className="w-16 h-16 text-[#c17f54] mx-auto mb-4 animate-spin" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            Menginisiasi Pembayaran
          </h2>
          <p className="text-gray-600">Menghubungkan ke payment gateway...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Cash Payment Modal */}
      {showCashModal && order && (
        <CashPaymentModal
          totalAmount={parseFloat(String(order.totalAmount))}
          onConfirm={handleCashPayment}
          onCancel={handleCancelOrder}
          isProcessing={processCashMutation.isPending}
          isCancelling={cancelOrderMutation.isPending}
        />
      )}

      {/* Fallback UI (should not be visible normally) */}
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 shadow-lg max-w-md w-full text-center">
          <Loader2 className="w-16 h-16 text-[#c17f54] mx-auto mb-4 animate-spin" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            Memproses Pembayaran
          </h2>
          <p className="text-gray-600">
            Order #{order?.id} - Total: Rp{" "}
            {parseFloat(String(order?.totalAmount || 0)).toLocaleString(
              "id-ID"
            )}
          </p>
        </div>
      </div>
    </>
  );
}
