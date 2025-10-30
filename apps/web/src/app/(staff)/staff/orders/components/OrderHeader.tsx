"use client";

import { ArrowLeft, RefreshCw, LogOut } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";

interface OrderHeaderProps {
  username: string;
  onRefresh: () => void;
  onLogout: () => void;
  isRefreshing?: boolean;
  isLoggingOut?: boolean;
}

export default function OrderHeader({
  username,
  onRefresh,
  onLogout,
  isRefreshing = false,
  isLoggingOut = false,
}: OrderHeaderProps) {
  const router = useRouter();
  const handleBack = () => {
    router.push("/staff/dashboard");
  };
  return (
    <div className="bg-white border-b border-gray-200 px-4 sm:px-6 lg:px-8 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={handleBack}
            className="p-2 hover:bg-zinc-100 rounded-lg transition-colors text-zinc-600 hover:text-zinc-900"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <Image
            src="/logo/wulflogo.png"
            alt="Wolf Logo"
            width={48}
            height={48}
            className="w-10 h-10 sm:w-12 sm:h-12 object-contain"
            priority
          />

          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Order Monitoring
            </h1>
            <p className="text-sm text-gray-600">
              Welcome, <span className="font-semibold">{username}</span>
            </p>
          </div>
        </div>

        {/* Desktop Actions */}
        <div className="hidden sm:flex items-center gap-3">
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-800 transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
          <button
            onClick={onLogout}
            disabled={isLoggingOut}
            className="flex items-center gap-2 text-sm text-red-600 hover:text-red-800 transition-colors disabled:opacity-50 ml-auto"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>

        {/* Mobile Actions */}
        <div className="flex sm:hidden items-center gap-2">
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 text-gray-600 ${
                isRefreshing ? "animate-spin" : ""
              }`}
            />
          </button>
          <button
            onClick={onLogout}
            disabled={isLoggingOut}
            className="p-2 rounded-lg hover:bg-red-50 disabled:opacity-50"
          >
            <LogOut className="w-4 h-4 text-red-600" />
          </button>
        </div>
      </div>
    </div>
  );
}
