"use client";

import Image from "next/image";
import { LogOut, RefreshCw, ArrowLeft, Menu, X, Printer } from "lucide-react";

interface KitchenHeaderProps {
  username?: string;
  preparingCount: number;
  readyCount: number;
  servedCount: number;
  onRefresh: () => void;
  onLogout: () => void;
  onBack: () => void;
  isRefreshing?: boolean;
  isLoggingOut?: boolean;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  isMobile: boolean;
  // NEW: Printer controls
  onOpenPrinterSettings?: () => void;
  isPrinterEnabled?: boolean;
}

export function KitchenHeader({
  username,
  preparingCount,
  readyCount,
  servedCount,
  onRefresh,
  onLogout,
  onBack,
  isRefreshing,
  isLoggingOut,
  sidebarOpen,
  onToggleSidebar,
  isMobile,
  onOpenPrinterSettings,
  isPrinterEnabled = false,
}: KitchenHeaderProps) {
  // Render Mobile Header
  if (isMobile) {
    return (
      <div className="bg-white border-b border-[#E3E3E3]">
        {/* Top Bar */}
        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <button
                onClick={onBack}
                className="p-2 rounded-lg hover:bg-gray-100"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <button
                onClick={onToggleSidebar}
                className="p-2 rounded-lg hover:bg-gray-100"
              >
                {sidebarOpen ? (
                  <X className="w-5 h-5" />
                ) : (
                  <Menu className="w-5 h-5" />
                )}
              </button>
              <div className="flex items-center gap-2">
                <Image
                  src="/logo/wulflogo.png"
                  alt="Wolf Logo"
                  width={32}
                  height={32}
                  className="object-contain w-6 h-6"
                  priority
                />
                <h1 className="text-xl font-bold text-[#313131]">Kitchen</h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {onOpenPrinterSettings && (
                <button
                  onClick={onOpenPrinterSettings}
                  className={`p-2 rounded-lg transition-colors ${
                    isPrinterEnabled
                      ? "bg-green-50 hover:bg-green-100"
                      : "hover:bg-gray-100"
                  }`}
                  title={
                    isPrinterEnabled ? "Printer enabled" : "Printer disabled"
                  }
                >
                  <Printer
                    className={`w-4 h-4 ${
                      isPrinterEnabled ? "text-green-600" : "text-gray-600"
                    }`}
                  />
                </button>
              )}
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

          {/* Stats Summary */}
          <div className="grid grid-cols-3 gap-2">
            <div className="text-center p-2 bg-yellow-50 rounded-lg">
              <div className="text-lg font-bold text-yellow-700">
                {preparingCount}
              </div>
              <div className="text-xs text-yellow-600">Preparing</div>
            </div>
            <div className="text-center p-2 bg-blue-50 rounded-lg">
              <div className="text-lg font-bold text-blue-700">
                {readyCount}
              </div>
              <div className="text-xs text-blue-600">Ready</div>
            </div>
            <div className="text-center p-2 bg-green-50 rounded-lg">
              <div className="text-lg font-bold text-green-700">
                {servedCount}
              </div>
              <div className="text-xs text-green-600">Served</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Render Desktop Header (in sidebar)
  return (
    <div className="p-6 border-b border-[#E3E3E3]">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2 hover:bg-orange-100 rounded-lg transition-colors text-gray-500 hover:text-gray-700"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <Image
            src="/logo/wulflogo.png"
            alt="Wolf Logo"
            width={40}
            height={40}
            className="object-contain w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12"
            priority
          />
          <h1 className="text-2xl font-bold text-[#313131]">Kitchen</h1>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2 mb-3">
        {onOpenPrinterSettings && (
          <button
            onClick={onOpenPrinterSettings}
            className={`flex items-center gap-2 text-sm transition-colors ${
              isPrinterEnabled
                ? "text-green-600 hover:text-green-800"
                : "text-gray-600 hover:text-gray-800"
            }`}
            title={isPrinterEnabled ? "Printer enabled" : "Printer disabled"}
          >
            <Printer className="w-4 h-4" />
            Printer
            {isPrinterEnabled && (
              <span className="px-1.5 py-0.5 bg-green-100 text-green-700 rounded text-xs font-medium">
                ON
              </span>
            )}
          </button>
        )}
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

      {/* Status Summary */}
      <div className="grid grid-cols-3 gap-2">
        <div className="text-center p-2 bg-yellow-50 rounded-lg">
          <div className="text-lg font-bold text-yellow-700">
            {preparingCount}
          </div>
          <div className="text-xs text-yellow-600">Preparing</div>
        </div>
        <div className="text-center p-2 bg-blue-50 rounded-lg">
          <div className="text-lg font-bold text-blue-700">{readyCount}</div>
          <div className="text-xs text-blue-600">Ready</div>
        </div>
        <div className="text-center p-2 bg-green-50 rounded-lg">
          <div className="text-lg font-bold text-green-700">{servedCount}</div>
          <div className="text-xs text-green-600">Served</div>
        </div>
      </div>
    </div>
  );
}
