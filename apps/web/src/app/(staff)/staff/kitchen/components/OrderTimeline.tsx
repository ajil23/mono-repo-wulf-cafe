"use client";

import { ChefHat, CheckCheck, Utensils, CheckCircle } from "lucide-react";
import type { KitchenTicket } from "@wulfcafe/shared";

interface OrderTimelineProps {
  ticket: KitchenTicket;
}

export function OrderTimeline({ ticket }: OrderTimelineProps) {
  const statusSteps = [
    {
      key: "PREPARING" as const,
      label: "Prepairing",
      description: "Pesanan sedang dibuat oleh dapur",
      icon: ChefHat,
      color: "bg-yellow-100 text-yellow-800 border-yellow-300",
    },
    {
      key: "READY" as const,
      label: "Ready",
      description: "Pesanan sudah siap untuk diantar",
      icon: CheckCheck,
      color: "bg-blue-100 text-blue-800 border-blue-300",
    },
    {
      key: "SERVED" as const,
      label: "Served",
      description: "Pesanan telah sampai ke meja",
      icon: Utensils,
      color: "bg-green-100 text-green-800 border-green-300",
    },
  ];

  const currentStatusIndex = statusSteps.findIndex(
    (s) => s.key === ticket.status
  );

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#E3E3E3]">
      <h3 className="text-xl font-bold text-[#313131] mb-6">Status Pesanan</h3>
      <div className="relative">
        <div
          className="absolute left-5 top-0 w-0.5 bg-[#E3E3E3]"
          style={{ height: "12rem" }}
        ></div>
        <div className="space-y-6">
          {statusSteps.map((step, index) => {
            const isCompleted = currentStatusIndex >= index;
            const IconComponent = step.icon;

            return (
              <div key={step.key} className="flex items-start gap-4 relative">
                <div
                  className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center border-2 z-10 ${
                    isCompleted
                      ? "bg-[#c17f54] border-[#c17f54] text-white"
                      : "bg-white border-[#E3E3E3] text-[#A0A0A0]"
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle className="w-5 h-5" />
                  ) : (
                    <IconComponent className="w-5 h-5" />
                  )}
                </div>
                <div className="flex-1 pb-6">
                  <h4
                    className={`font-bold ${
                      isCompleted ? "text-[#313131]" : "text-[#A0A0A0]"
                    }`}
                  >
                    {step.label}
                  </h4>
                  <p
                    className={`mt-1 text-sm ${
                      isCompleted ? "text-[#5A5A5A]" : "text-[#A0A0A0]"
                    }`}
                  >
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
