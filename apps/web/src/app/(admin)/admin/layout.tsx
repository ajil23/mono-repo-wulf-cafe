"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Poppins } from "next/font/google";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useStaffStore } from "@/lib/stores/staff.store";
import "@/app/globals.css";

const poppins = Poppins({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { isAuthenticated, hasHydrated, token, hasRole } = useStaffStore();

  useEffect(() => {
    if (!hasHydrated) return;

    // kalau belum login, redirect ke login admin
    if (!isAuthenticated || !token) {
      console.warn("Not authenticated, redirecting to admin login");
      router.push("/login");
      return;
    }

    // kalau bukan admin, redirect ke staff dashboard
    if (!hasRole("ADMIN")) {
      toast.error("You do not have access to the admin panel");
      router.push("/staff/dashboard");
      return;
    }
  }, [isAuthenticated, hasHydrated, token, router]);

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
    <main className={`min-h-screen bg-white ${poppins.className}`}>
      {children}
    </main>
  );
}
