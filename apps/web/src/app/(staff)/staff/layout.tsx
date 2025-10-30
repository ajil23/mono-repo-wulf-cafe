"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Poppins } from "next/font/google";
import { useStaffStore } from "@/lib/stores/staff.store";
import { Loader2 } from "lucide-react";
import "@/app/globals.css";
import { toast } from "sonner";

const poppins = Poppins({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { isAuthenticated, hasHydrated, token, hasRole } = useStaffStore();

  // Tunggu sampai Zustand selesai load dari localStorage
  useEffect(() => {
    if (!hasHydrated) return;

    if (!isAuthenticated || !token) {
      console.warn("Not authenticated, redirecting to login");
      router.push("/login");
    }

    const currentPath = window.location.pathname;

    // Contoh: Kitchen staff tidak bisa akses order tracking
    if (
      currentPath.includes("/staff/orders") &&
      !hasRole("WAITER", "ADMIN", "CASHIER", "HEADCHEF")
    ) {
      toast.error("You do not have access to this page");
      router.push("/staff/kitchen"); // redirect ke page mereka
    }
  }, [isAuthenticated, hasHydrated, token, router]);

  // Saat belum rehydrate → tampilkan loading
  if (!hasHydrated) {
    return (
      <div
        className={`min-h-screen flex flex-col items-center justify-center bg-zinc-50 ${poppins.className}`}
      >
        <Loader2 className="w-12 h-12 animate-spin text-amber-700 mb-4" />
        <p className="text-zinc-600">Loading session...</p>
      </div>
    );
  }

  // Saat sudah hydrate tapi belum login
  if (!isAuthenticated || !token) {
    return (
      <div
        className={`min-h-screen flex flex-col items-center justify-center bg-zinc-50 ${poppins.className}`}
      >
        <Loader2 className="w-12 h-12 animate-spin text-amber-700 mb-4" />
        <p className="text-zinc-600">Checking authentication...</p>
      </div>
    );
  }

  return (
    <main className={`min-h-screen bg-zinc-50 ${poppins.className}`}>
      {children}
    </main>
  );
}
