"use client";

import { useState, useEffect } from "react";
import { Clock, AlertTriangle } from "lucide-react";

interface PaymentCountdownProps {
  /**
   * Order creation timestamp - countdown starts from here
   */
  createdAt: Date | string;

  /**
   * Duration in seconds (default: 420 = 7 minutes for stock reserve)
   */
  durationSeconds?: number;

  /**
   * Callback when timer expires
   */
  onExpired?: () => void;

  /**
   * Display variant
   * - full: Large banner with progress bar
   * - compact: Small inline timer
   */
  variant?: "full" | "compact";

  /**
   * Show warning state when remaining time <= this value (seconds)
   * Default: 120 seconds (2 minutes)
   */
  showWarningAt?: number;

  /**
   * Show critical state when remaining time <= this value (seconds)
   * Default: 60 seconds (1 minute)
   */
  showCriticalAt?: number;
}

export function PaymentCountdown({
  createdAt,
  durationSeconds = 420, // 7 minutes default
  onExpired,
  variant = "full",
  showWarningAt = 120,
  showCriticalAt = 60,
}: PaymentCountdownProps) {
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = new Date().getTime();
      const created = new Date(createdAt).getTime();
      const expiry = created + durationSeconds * 1000;
      const diff = Math.floor((expiry - now) / 1000);
      return Math.max(0, diff);
    };

    // Initial calculation
    const initial = calculateTimeLeft();
    setTimeLeft(initial);

    // If already expired on mount
    if (initial === 0) {
      setIsExpired(true);
      onExpired?.();
      return;
    }

    // Update every second
    const interval = setInterval(() => {
      const remaining = calculateTimeLeft();
      setTimeLeft(remaining);

      if (remaining === 0 && !isExpired) {
        setIsExpired(true);
        onExpired?.();
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [createdAt, durationSeconds, isExpired, onExpired]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const isWarning = timeLeft <= showWarningAt && timeLeft > showCriticalAt;
  const isCritical = timeLeft <= showCriticalAt && timeLeft > 0;
  const progressPercentage = (timeLeft / durationSeconds) * 100;

  // Compact variant - for floating banners
  if (variant === "compact") {
    return (
      <div className="flex items-center gap-2 justify-center">
        {isCritical && (
          <AlertTriangle className="w-4 h-4 text-white animate-pulse" />
        )}
        <Clock
          className={`w-4 h-4 ${isCritical ? "text-white" : "text-white/90"}`}
        />
        <span
          className={`font-mono font-bold text-sm ${
            isCritical ? "animate-pulse" : ""
          }`}
        >
          {minutes}:{seconds.toString().padStart(2, "0")}
        </span>
      </div>
    );
  }

  // Full variant - for page banners (SIMPLE VERSION)
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 sm:p-4 mb-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-700" />
          <span className="text-sm text-gray-700">
            Selesaikan pembayaran dalam
          </span>
        </div>
        <div className="font-mono font-bold text-lg text-amber-900">
          {minutes}:{seconds.toString().padStart(2, "0")}
        </div>
      </div>
    </div>
  );
}
