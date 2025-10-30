import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import GatewayPaymentContent from "./GatewayPaymentContent";

// Loading fallback component
function GatewayPaymentLoading() {
  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
      <div className="text-center text-white">
        <Loader2 className="w-12 h-12 animate-spin mx-auto mb-4" />
        <p>Memuat payment gateway...</p>
      </div>
    </div>
  );
}

export default function GatewayPaymentPage() {
  return (
    <Suspense fallback={<GatewayPaymentLoading />}>
      <GatewayPaymentContent />
    </Suspense>
  );
}
