"use client";

import { Wallet, CreditCard } from "lucide-react";

type PaymentMethodType = "CASH" | "GATEWAY";

interface PaymentMethodSelectorProps {
  selectedMethod: PaymentMethodType | null;
  onMethodSelect: (method: PaymentMethodType) => void;
}

const paymentMethods = [
  {
    id: "CASH" as PaymentMethodType,
    name: "Tunai",
    icon: Wallet,
    description: "Pembayaran dengan uang tunai",
    color: "green",
  },
  {
    id: "GATEWAY" as PaymentMethodType,
    name: "Payment Gateway",
    icon: CreditCard,
    description: "Kartu Kredit/Debit via Xendit",
    color: "blue",
  },
];

export default function PaymentMethodSelector({
  selectedMethod,
  onMethodSelect,
}: PaymentMethodSelectorProps) {
  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
      <h3 className="text-xl font-bold text-gray-900 mb-6">
        Metode Pembayaran
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {paymentMethods.map((method) => {
          const IconComponent = method.icon;
          const isSelected = selectedMethod === method.id;

          return (
            <button
              key={method.id}
              onClick={() => onMethodSelect(method.id)}
              className={`p-6 border-2 rounded-xl text-left transition-all ${
                isSelected
                  ? "border-[#c17f54] bg-orange-50 shadow-md scale-105"
                  : "border-gray-200 bg-white hover:border-[#c17f54] hover:shadow-md"
              }`}
            >
              <div className="flex items-start gap-4">
                <div
                  className={`p-3 rounded-lg ${
                    isSelected
                      ? method.color === "green"
                        ? "bg-green-100"
                        : "bg-blue-100"
                      : "bg-gray-100"
                  }`}
                >
                  <IconComponent
                    className={`w-6 h-6 ${
                      isSelected
                        ? method.color === "green"
                          ? "text-green-600"
                          : "text-blue-600"
                        : "text-gray-600"
                    }`}
                  />
                </div>

                <div className="flex-1">
                  <h4
                    className={`font-bold text-lg mb-1 ${
                      isSelected ? "text-[#c17f54]" : "text-gray-900"
                    }`}
                  >
                    {method.name}
                  </h4>
                  <p
                    className={`text-sm ${
                      isSelected ? "text-[#b57049]" : "text-gray-600"
                    }`}
                  >
                    {method.description}
                  </p>
                </div>

                {isSelected && (
                  <div className="w-6 h-6 bg-[#c17f54] rounded-full flex items-center justify-center">
                    <svg
                      className="w-4 h-4 text-white"
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path d="M5 13l4 4L19 7"></path>
                    </svg>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
