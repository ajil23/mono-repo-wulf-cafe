"use client";

import { Timer } from "lucide-react";
import type { KitchenTicket } from "@wulfcafe/shared";

interface OrderCardProps {
  ticket: KitchenTicket;
  isSelected: boolean;
  onClick: () => void;
  currentTime: Date;
  className: string;
}

export function OrderCard({
  ticket,
  isSelected,
  onClick,
  currentTime,
}: OrderCardProps) {
  const getCurrentProcessingTime = () => {
    const orderTime = new Date(ticket.createdAt);
    const diffMs = currentTime.getTime() - orderTime.getTime();
    return Math.floor(diffMs / 60000);
  };

  const formatDuration = () => {
    const orderTime = new Date(ticket.createdAt);
    const diffMs = currentTime.getTime() - orderTime.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return "Baru saja";
    if (diffMins < 60) return `${diffMins}m yang lalu`;

    const diffHours = Math.floor(diffMins / 60);
    return `${diffHours}j ${diffMins % 60}m yang lalu`;
  };

  const getTableLabel = () => {
    if (ticket.displayTableLabel) {
      return ticket.displayTableLabel;
    }

    if (ticket.tableLabels) {
      if (Array.isArray(ticket.tableLabels) && ticket.tableLabels.length > 0) {
        return ticket.tableLabels.join(", ");
      }
      if (typeof ticket.tableLabels === "string") {
        return ticket.tableLabels;
      }
    }

    return "N/A";
  };

  const statusSteps = [
    {
      key: "PREPARING" as const,
      label: "Prepairing",
      color: "bg-yellow-100 text-yellow-800 border-yellow-300",
    },
    {
      key: "READY" as const,
      label: "Ready",
      color: "bg-blue-100 text-blue-800 border-blue-300",
    },
    {
      key: "SERVED" as const,
      label: "served",
      color: "bg-green-100 text-green-800 border-green-300",
    },
  ];

  const statusInfo = statusSteps.find((step) => step.key === ticket.status);

  return (
    <button
      onClick={onClick}
      className={`w-full p-4 text-left border-b border-[#E3E3E3] hover:bg-gray-50 transition-colors ${
        isSelected ? "bg-[#FFF8F3] border-r-2 border-r-[#c17f54]" : ""
      }`}
    >
      <div className="flex justify-between items-start mb-2">
        <div>
          <h3 className="font-bold text-[#313131] text-sm">{ticket.id}</h3>
          <p className="text-xs text-[#5A5A5A]">Meja {getTableLabel()}</p>
        </div>
        <span
          className={`px-2 py-1 rounded-full text-xs font-medium ${statusInfo?.color}`}
        >
          {statusInfo?.label}
        </span>
      </div>

      <div className="text-xs text-[#5A5A5A] mb-2">
        {ticket.customerName || "Guest"} • {formatDuration()}
      </div>

      <div className="flex justify-between items-center text-xs text-[#313131]">
        <span>{ticket.orderItems.length} item</span>
        {ticket.status === "PREPARING" && (
          <div className="flex items-center gap-1 text-yellow-600">
            <Timer className="w-3 h-3" />
            <span>{getCurrentProcessingTime()}m</span>
          </div>
        )}
      </div>
    </button>
  );
}
