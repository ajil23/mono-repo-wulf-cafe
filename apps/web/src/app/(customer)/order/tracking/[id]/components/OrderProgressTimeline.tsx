import { CheckCircle } from "lucide-react";
import { OrderStatus } from "@wulfcafe/shared";
import { formatOrderStatus } from "@/lib/utils/format";

interface ProgressStep {
  key: OrderStatus;
  label: string;
  description: string;
}

interface OrderProgressTimelineProps {
  currentStatus: OrderStatus;
  steps: ProgressStep[];
}

export function OrderProgressTimeline({
  currentStatus,
  steps,
}: OrderProgressTimelineProps) {
  return (
    <div className="bg-white rounded-2xl shadow-lg p-4 sm:p-6">
      <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-4 sm:mb-6">
        Status Pesanan
      </h3>
      <div className="relative">
        {/* Vertical Line */}
        <div
          className="absolute left-4 sm:left-5 top-0 w-0.5 bg-gray-200"
          style={{ height: `${(steps.length - 1) * 6}rem` }}
        ></div>

        <div className="space-y-6">
          {steps.map((step, index) => {
            const isCompleted =
              steps.findIndex((s) => s.key === currentStatus) >= index;
            const isCurrent = currentStatus === step.key;

            return (
              <div
                key={step.key}
                className="flex items-start gap-3 sm:gap-4 relative"
              >
                {/* Status Circle */}
                <div
                  className={`flex-shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center border-2 z-10 transition-all ${
                    isCompleted
                      ? "bg-[#c17f54] border-[#c17f54] text-white shadow-md"
                      : "bg-white border-gray-300 text-gray-400"
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5" />
                  ) : (
                    <span className="text-xs sm:text-sm font-bold">
                      {index + 1}
                    </span>
                  )}
                </div>

                {/* Status Content */}
                <div
                  className={`flex-1 ${
                    index === steps.length - 1 ? "" : "pb-6"
                  }`}
                >
                  <h4
                    className={`font-bold text-sm sm:text-base ${
                      isCompleted ? "text-gray-900" : "text-gray-400"
                    }`}
                  >
                    {step.label}
                  </h4>
                  <p
                    className={`mt-1 text-xs sm:text-sm ${
                      isCompleted ? "text-gray-600" : "text-gray-400"
                    }`}
                  >
                    {step.description}
                  </p>
                  {isCurrent && (
                    <div className="mt-2 inline-block">
                      <span className="text-xs font-medium text-[#c17f54] bg-[#fff8f3] px-2 py-1 rounded-full">
                        Sedang berlangsung
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
