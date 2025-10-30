import { LucideIcon } from "lucide-react";
import { ReactNode } from "react";

interface PaymentMethodCardProps {
  method: "qris" | "gateway";
  icon: LucideIcon;
  title: string;
  description: string;
  emoji: string | ReactNode;
  isSelected: boolean;
  onClick: () => void;
}

export function PaymentMethodCard({
  method,
  icon: Icon,
  title,
  description,
  emoji,
  isSelected,
  onClick,
}: PaymentMethodCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full p-4 sm:p-5 border-2 rounded-xl text-left transition-all ${
        isSelected
          ? "border-[#c17f54] bg-[#f9f2ed] shadow-md"
          : "border-gray-300 hover:border-gray-400 hover:bg-gray-50"
      }`}
    >
      <div className="flex items-center gap-3 sm:gap-4">
        {/* Radio Button */}
        <div
          className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
            isSelected ? "border-[#c17f54] bg-[#c17f54]" : "border-gray-400"
          }`}
        >
          {isSelected && (
            <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 bg-white rounded-full"></div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-gray-900 text-sm sm:text-base mb-1">
            {title}
          </div>
          <div className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            {description}
          </div>
        </div>

        {/* Emoji Icon */}
        <div className="text-2xl sm:text-3xl flex-shrink-0">{emoji}</div>
      </div>
    </button>
  );
}
