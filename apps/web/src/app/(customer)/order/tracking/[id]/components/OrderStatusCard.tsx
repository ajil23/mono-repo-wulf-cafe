import { LucideIcon } from "lucide-react";

interface OrderStatusCardProps {
  icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  label: string;
  description: string;
  orderId: number;
}

export function OrderStatusCard({
  icon: Icon,
  iconBg,
  iconColor,
  label,
  description,
  orderId,
}: OrderStatusCardProps) {
  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden">
      <div className="bg-[#fff8f3] p-4 sm:p-6 text-center border-b border-gray-200">
        <div className="flex justify-center mb-4">
          <div
            className={`w-16 h-16 sm:w-20 sm:h-20 ${iconBg} rounded-full flex items-center justify-center border border-gray-200 shadow-sm`}
          >
            <Icon className={`w-8 h-8 sm:w-10 sm:h-10 ${iconColor}`} />
          </div>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">
          {label}
        </h2>
        <p className="text-sm sm:text-base text-gray-600 mb-4">{description}</p>
        <div className="border-t border-gray-200 pt-3 sm:pt-4">
          <p className="text-xs text-gray-500">Order ID</p>
          <p className="text-base sm:text-lg font-bold text-[#c17f54]">
            #{orderId}
          </p>
        </div>
      </div>
    </div>
  );
}
