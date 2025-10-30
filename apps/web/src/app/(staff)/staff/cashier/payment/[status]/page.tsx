"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, CheckCircle, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { useOrderByIdForStaff } from "@/lib/hooks/useOrder";
import { useCashierOrderStore } from "@/lib/stores/cashierOrder.store";

export default function PaymentSuccessPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resetCashierStore = useCashierOrderStore((s) => s.reset);

  const paymentIdParam = searchParams.get("paymentId");
  const orderId = paymentIdParam ? parseInt(paymentIdParam) : 0;

  const {
    data: order,
    isLoading,
    error,
  } = useOrderByIdForStaff(orderId, !!orderId && orderId > 0);

  useEffect(() => {
    if (order) {
      // Reset cashier store on successful payment
      resetCashierStore();

      toast.success("Pembayaran berhasil!", {
        description: `Order #${order.id} telah dikonfirmasi`,
        duration: 3000,
      });

      // Auto redirect after 3 seconds
      const timer = setTimeout(() => {
        router.push("/staff/orders");
      }, 3000);

      return () => clearTimeout(timer);
    }
  }, [order, resetCashierStore, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 shadow-lg max-w-md w-full text-center">
          <Loader2 className="w-16 h-16 text-[#c17f54] mx-auto mb-4 animate-spin" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            Memverifikasi Pembayaran
          </h2>
          <p className="text-gray-600">Mohon tunggu sebentar...</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 shadow-lg max-w-md w-full text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">❌</span>
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            Gagal Verifikasi
          </h2>
          <p className="text-gray-600 mb-6">
            Tidak dapat memverifikasi status pembayaran. Silakan cek di daftar
            pesanan.
          </p>
          <button
            onClick={() => router.push("/staff/orders")}
            className="w-full bg-[#c17f54] text-white py-3 px-4 rounded-lg hover:bg-[#b57049] transition-colors font-medium"
          >
            Lihat Daftar Pesanan
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-8 shadow-lg max-w-md w-full text-center">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircle className="w-12 h-12 text-green-600" />
        </div>

        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          Pembayaran Berhasil!
        </h2>

        <p className="text-gray-600 mb-6">
          Order telah dikonfirmasi dan dikirim ke dapur
        </p>

        <div className="bg-gray-50 rounded-xl p-4 mb-6">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-gray-600">Order ID</span>
            <span className="font-semibold text-gray-900">#{order.id}</span>
          </div>
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm text-gray-600">Total Pembayaran</span>
            <span className="font-semibold text-gray-900">
              Rp {parseFloat(String(order.totalAmount)).toLocaleString("id-ID")}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-600">Status</span>
            <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">
              {order.status}
            </span>
          </div>
        </div>

        <button
          onClick={() => router.push("/staff/orders")}
          className="w-full bg-[#c17f54] text-white py-3 px-4 rounded-lg hover:bg-[#b57049] transition-colors font-medium flex items-center justify-center gap-2"
        >
          Lihat Daftar Pesanan
          <ArrowRight className="w-5 h-5" />
        </button>

        <p className="text-xs text-gray-500 mt-4">
          Redirect otomatis dalam 3 detik...
        </p>
      </div>
    </div>
  );
}
