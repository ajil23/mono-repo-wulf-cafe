"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useOrderById } from "@/lib/hooks/useOrder";
import { useInitiateGatewayPayment } from "@/lib/hooks/usePayment";
import { useCartStore } from "@/lib/stores/cart.store"; // NEW
import { useOrderTrackingSocket } from "@/lib/hooks/socket/useCustomerOrderSocket"; // NEW
import { Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { OrderStatus } from "@wulfcafe/shared"; // NEW

export default function GatewayPaymentContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = Number(searchParams.get("orderId"));

  const hasInitiatedRef = useRef(false);
  const [isCanceled, setIsCanceled] = useState(false); // NEW

  // NEW: Get session info
  const sessionId = useCartStore((s) => s.sessionId);

  const { data: order, isLoading: orderLoading } = useOrderById(
    orderId,
    !!orderId
  );
  const initiatePayment = useInitiateGatewayPayment();

  // NEW: Listen to order status changes
  useOrderTrackingSocket({
    orderId,
    tableIds: order?.tableIds || [],
    guestSessionId: sessionId,
    onStatusChanged: (status) => {
      console.log("Gateway page - Order status changed:", status);

      // CRITICAL: Handle cancellation
      if (status === OrderStatus.CANCELED) {
        setIsCanceled(true);

        toast.error("Pesanan dibatalkan", {
          description: "Waktu pembayaran telah habis.",
          duration: 5000,
        });

        // Clear session
        useCartStore.getState().clearSession();

        // Redirect after showing message
        setTimeout(() => {
          router.push("/menu");
        }, 2000);
      }
    },
    enableToast: false,
  });

  useEffect(() => {
    // NEW: Check if already canceled
    if (order && order.status === OrderStatus.CANCELED) {
      setIsCanceled(true);
      toast.error("Pesanan sudah dibatalkan");
      setTimeout(() => {
        router.push("/menu");
      }, 2000);
      return;
    }

    // Guard: only run once even in Strict Mode
    if (order && !hasInitiatedRef.current && !isCanceled) {
      hasInitiatedRef.current = true;

      const successUrl = `${window.location.origin}/order/tracking/${orderId}`;
      const failureUrl = `${window.location.origin}/payment/select?orderId=${orderId}`;

      initiatePayment.mutate(
        {
          orderId: order.id,
          amount: Number(order.totalAmount),
          successUrl,
          failureUrl,
        },
        {
          onSuccess: (data) => {
            if (data.paymentUrl) {
              toast.success("Mengarahkan ke payment gateway...");
              window.location.href = data.paymentUrl;
            } else {
              toast.error("Payment URL tidak ditemukan");
              hasInitiatedRef.current = false;
              router.push(`/payment/select?orderId=${orderId}`);
            }
          },
          onError: () => {
            toast.error("Gagal memulai pembayaran. Silakan coba lagi");
            hasInitiatedRef.current = false;
            router.push(`/payment/select?orderId=${orderId}`);
          },
        }
      );
    }
  }, [order, orderId, isCanceled]);

  // NEW: Show canceled state
  if (isCanceled) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="text-center text-white max-w-md">
          <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">Pesanan Dibatalkan</h2>
          <p className="text-zinc-400 mb-4">
            Waktu pembayaran telah habis. Anda akan diarahkan kembali ke menu.
          </p>
          <Loader2 className="w-6 h-6 animate-spin mx-auto text-zinc-400" />
        </div>
      </div>
    );
  }

  if (orderLoading || initiatePayment.isPending) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="text-center text-white">
          <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4" />
          <p className="mb-2">Mengarahkan ke payment gateway...</p>
          <p className="text-sm text-zinc-400">
            Mohon tunggu, jangan tutup halaman ini
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
      <div className="text-center text-white">
        <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4" />
        <p>Memproses pembayaran...</p>
      </div>
    </div>
  );
}
