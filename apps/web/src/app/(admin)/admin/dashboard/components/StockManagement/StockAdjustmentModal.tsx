"use client";

import { useState } from "react";
import { X, Plus, Minus } from "lucide-react";

interface StockAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => void;
  ingredient: any;
}

export function StockAdjustmentModal({
  isOpen,
  onClose,
  onSubmit,
  ingredient,
}: StockAdjustmentModalProps) {
  const [adjustmentType, setAdjustmentType] = useState<"add" | "set">("add");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  const handleSubmit = () => {
    if (!amount || !reason) return;

    const newStock =
      adjustmentType === "add"
        ? ingredient.currentStock + parseFloat(amount)
        : parseFloat(amount);

    onSubmit({
      ingredientId: ingredient.id,
      newStock,
      reason,
    });

    setAmount("");
    setReason("");
    onClose();
  };

  if (!isOpen || !ingredient) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">
            Adjust Stock - {ingredient.name}
          </h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="p-4 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600">Current Stock</p>
            <p className="text-2xl font-bold text-gray-900">
              {ingredient.currentStock} {ingredient.unit}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Adjustment Type
            </label>
            <div className="flex gap-2">
              <button
                onClick={() => setAdjustmentType("add")}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg border-2 transition-colors ${
                  adjustmentType === "add"
                    ? "border-[#c17f54] bg-[#c17f54]/10 text-[#c17f54]"
                    : "border-gray-300 text-gray-600 hover:border-gray-400"
                }`}
              >
                <Plus className="w-4 h-4" />
                Add Stock
              </button>
              <button
                onClick={() => setAdjustmentType("set")}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg border-2 transition-colors ${
                  adjustmentType === "set"
                    ? "border-[#c17f54] bg-[#c17f54]/10 text-[#c17f54]"
                    : "border-gray-300 text-gray-600 hover:border-gray-400"
                }`}
              >
                <Minus className="w-4 h-4" />
                Set Stock
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {adjustmentType === "add" ? "Amount to Add" : "New Stock Level"} *
            </label>
            <div className="relative">
              <input
                type="number"
                required
                min="0"
                step="0.1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 pr-16 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">
                {ingredient.unit}
              </span>
            </div>
          </div>

          {adjustmentType === "add" && amount && (
            <div className="p-3 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-700">
                New stock will be:{" "}
                <span className="font-bold">
                  {(ingredient.currentStock + parseFloat(amount)).toFixed(2)}{" "}
                  {ingredient.unit}
                </span>
              </p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Reason *
            </label>
            <textarea
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              placeholder="e.g., New purchase, Inventory correction"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!amount || !reason}
              className="flex-1 px-4 py-2 bg-[#c17f54] text-white rounded-lg hover:bg-[#b57049] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Adjust Stock
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
