"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useCartStore } from "@/lib/stores/cart.store";
import { tableApi } from "@/lib/api/table.api";
import { OrderStatus, type QRCodeScanResponse } from "@wulfcafe/shared";
import { ErrorDisplay } from "@/components/error/ErrorDisplay";

export default function ScanQRPage() {
  const router = useRouter();
  const params = useParams();
  const qrCodeString = params.code as string;
  const setTableInfo = useCartStore((s) => s.setTableInfo);

  const [triggered, setTriggered] = useState(false);

  const { data, error, isSuccess, isError, isFetching, refetch } =
    useQuery<QRCodeScanResponse>({
      queryKey: ["qr-scan", qrCodeString],
      queryFn: () => tableApi.scanQRCode(qrCodeString),
      enabled: !!qrCodeString && !triggered,
      retry: 1,
      gcTime: 0,
    });

  // CRITICAL: Redirect with session-aware logic
  useEffect(() => {
    if (!isSuccess || !data?.table) return;

    setTriggered(true);

    // Save session info to cart store
    setTableInfo([data.table.id], qrCodeString, data.sessionId || "");

    // NEW: activeOrder is already filtered by backend (only for THIS session)
    if (data.activeOrder) {
      const { id: orderId, status } = data.activeOrder;

      // Redirect based on order status
      if (status === OrderStatus.PENDING) {
        router.push(`/payment/select?orderId=${orderId}`);
        return;
      }

      if (
        [OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.SERVED].includes(
          status
        )
      ) {
        router.push(`/order/tracking/${orderId}`);
        return;
      }
    }

    // No active order → go to menu
    router.push(`/menu?table=${data.table.id}&qr=${qrCodeString}`);
  }, [isSuccess, data, qrCodeString, setTableInfo, router]);

  console.log("QR scan data:", data);

  // error UI
  if (isError) {
    return (
      <ErrorDisplay
        error={error}
        variant="fullpage"
        onRetry={() => {
          setTriggered(false);
          refetch();
        }}
      />
    );
  }

  // loading UI
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-zinc-50">
      <div className="text-center">
        <Loader2 className="w-12 h-12 animate-spin text-amber-700 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-zinc-900 mb-2">
          Memverifikasi QR Code...
        </h2>
        <p className="text-zinc-600">
          {isFetching ? "Mohon tunggu sebentar" : "Menyiapkan data meja..."}
        </p>
      </div>
    </div>
  );
}
