import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import PaymentSelectContent from "./PaymentSelectContent";

// Loading fallback component
function PaymentSelectLoading() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="w-12 h-12 animate-spin text-[#c17f54] mx-auto mb-4" />
        <p className="text-gray-600">Memuat halaman pembayaran...</p>
      </div>
    </div>
  );
}

export default function PaymentSelectPage() {
  return (
    <Suspense fallback={<PaymentSelectLoading />}>
      <PaymentSelectContent />
    </Suspense>
  );
}
