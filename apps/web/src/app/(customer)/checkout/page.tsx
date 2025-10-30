"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Poppins } from "next/font/google";
import Image from "next/image";
import { ShoppingCart } from "lucide-react";
import { useCartStore } from "@/lib/stores/cart.store";
import { useCreateOrderFromQR } from "@/lib/hooks/useOrder";
import { toast } from "sonner";
import { CartSummary } from "./components/CartSummary";
import { CustomerInfoForm } from "./components/CustomerInfoForm";

const poppins = Poppins({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

export default function CheckoutPage() {
  const router = useRouter();

  // Store states
  const {
    items: cartItems,
    tableIds,
    qrCodeString,
    sessionId,
    customerName: savedCustomerName,
    getTotalItems,
    getTotalPrice,
    setCustomerName: saveCustomerName,
  } = useCartStore();

  // Local form state - auto-fill from store
  const [customerName, setCustomerName] = useState(savedCustomerName || "");
  const [isValidated, setIsValidated] = useState(false);

  const createOrder = useCreateOrderFromQR();

  // Validation effect
  useEffect(() => {
    if (isValidated) return;

    if (cartItems.length === 0) {
      toast.error("Keranjang kosong");
      router.push("/menu");
      return;
    }

    if (!tableIds.length || !qrCodeString || !sessionId) {
      toast.error("Session tidak valid. Silakan scan QR lagi");
      router.push("/");
      return;
    }

    setIsValidated(true);
  }, [
    cartItems.length,
    tableIds,
    qrCodeString,
    sessionId,
    router,
    isValidated,
  ]);

  const handleSubmit = async (e: React.FormEvent, orderNotes: string) => {
    e.preventDefault();

    if (!customerName.trim()) {
      toast.error("Nama harus diisi");
      return;
    }

    if (!tableIds.length || !qrCodeString || !sessionId) {
      toast.error("Informasi meja tidak valid");
      return;
    }

    try {
      // SAVE customer name to store for future orders
      saveCustomerName(customerName);

      const result = await createOrder.mutateAsync({
        source: "QR_SCAN",
        tableIds,
        qrCodeString,
        guestSessionId: sessionId,
        customerName: customerName.trim(),
        notes: orderNotes || undefined, // ← Order-level notes
        orderItems: cartItems.map((item) => ({
          menuItemId: item.id,
          qty: item.quantity,
          note: item.note, // ← Item-level note
        })),
      });

      toast.success("Order berhasil dibuat! Silakan lanjut ke pembayaran");
      router.push(`/payment/select?orderId=${result.order.id}`);
    } catch (error: any) {
      console.error("Create order error:", error);

      if (
        error?.message?.includes("session tidak ditemukan") ||
        error?.message?.includes("expired")
      ) {
        toast.error("Session Anda sudah expired. Silakan scan QR lagi");
        useCartStore.getState().clearSession();
        router.push("/");
        return;
      }

      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Gagal membuat pesanan. Silakan coba lagi"
      );
    }
  };

  const totalItems = getTotalItems();
  const totalPrice = getTotalPrice();
  const hasAutoFilled = !!savedCustomerName;

  // Empty cart state
  if (cartItems.length === 0) {
    return (
      <div
        className={`min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center p-4 ${poppins.className}`}
      >
        <div className="text-center">
          <div className="w-20 h-20 bg-[#c17f54]/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShoppingCart className="w-10 h-10 text-[#c17f54]" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Keranjang Kosong
          </h1>
          <p className="text-gray-600 mb-6">
            Silakan tambahkan menu terlebih dahulu
          </p>
          <button
            onClick={() => router.push("/menu")}
            className="bg-[#c17f54] text-white px-6 py-3 rounded-full hover:bg-[#b57049] transition-colors font-semibold"
          >
            Kembali ke Menu
          </button>
        </div>
      </div>
    );
  }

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

          <div className="flex gap-2">
            {/* Add More Button */}
            <button
              onClick={() => router.push("/menu")}
              className="bg-[#c17f54] text-white px-3 sm:px-4 py-2 rounded-full hover:bg-[#b57049] transition-colors text-xs sm:text-sm md:text-base font-semibold"
            >
              + Tambah Pesanan
            </button>
          </div>
        </header>

        <div className="px-4 sm:px-6">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 text-center mb-6 sm:mb-8">
            Checkout
          </h1>

          <div className="grid md:grid-cols-2 gap-6 sm:gap-8">
            {/* Form Data Pelanggan */}
            <CustomerInfoForm
              customerName={customerName}
              onCustomerNameChange={setCustomerName}
              isSubmitting={createOrder.isPending}
              onSubmit={handleSubmit}
              hasAutoFilled={hasAutoFilled}
            />

            {/* Ringkasan Pesanan */}
            <CartSummary
              items={cartItems}
              totalItems={totalItems}
              totalPrice={totalPrice}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
