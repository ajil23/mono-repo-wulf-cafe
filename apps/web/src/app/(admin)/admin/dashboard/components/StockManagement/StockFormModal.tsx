"use client";

import { useState, useEffect } from "react";
import { X } from "lucide-react";

interface StockFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => void;
  editData?: any;
}

export function StockFormModal({
  isOpen,
  onClose,
  onSubmit,
  editData,
}: StockFormModalProps) {
  const [formData, setFormData] = useState({
    name: "",
    unit: "",
    currentStock: "",
    lowStockAlert: "",
  });

  useEffect(() => {
    if (editData) {
      setFormData({
        name: editData.name || "",
        unit: editData.unit || "",
        currentStock: editData.currentStock?.toString() || "",
        lowStockAlert:
          editData.lowStockAlert?.toString() ||
          editData.minStock?.toString() ||
          "",
      });
    } else {
      setFormData({
        name: "",
        unit: "",
        currentStock: "",
        lowStockAlert: "",
      });
    }
  }, [editData, isOpen]);

  const handleSubmit = () => {
    onSubmit({
      ...formData,
      currentStock: parseFloat(formData.currentStock),
      lowStockAlert: formData.lowStockAlert
        ? parseFloat(formData.lowStockAlert)
        : undefined,
    });
  };

  if (!isOpen) return null;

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
            {editData ? "Edit Ingredient" : "Add Ingredient"}
          </h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Name *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              placeholder="e.g., Rice, Chicken, Oil"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Unit *
            </label>
            <input
              type="text"
              required
              value={formData.unit}
              onChange={(e) =>
                setFormData({ ...formData, unit: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              placeholder="e.g., kg, liters, pcs"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Current Stock *
            </label>
            <input
              type="number"
              required
              min="0"
              step="0.1"
              value={formData.currentStock}
              onChange={(e) =>
                setFormData({ ...formData, currentStock: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Low Stock Alert Threshold
            </label>
            <input
              type="number"
              min="0"
              step="0.1"
              value={formData.lowStockAlert}
              onChange={(e) =>
                setFormData({ ...formData, lowStockAlert: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              placeholder="Optional"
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
              className="flex-1 px-4 py-2 bg-[#c17f54] text-white rounded-lg hover:bg-[#b57049] transition-colors"
            >
              {editData ? "Update" : "Create"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
