"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { formatTime } from "@/lib/utils/format";

export function LiveClock() {
  const [now, setNow] = useState(new Date());

  // Update setiap 30 detik
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 30 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Format tanggal dalam bahasa Indonesia
  const formattedDate = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(now);

  return (
    <div className="flex items-center gap-2 text-sm text-gray-600">
      <Clock className="w-4 h-4" />
      <span className="font-medium">
        {formattedDate} • {formatTime(now)}
      </span>
    </div>
  );
}
