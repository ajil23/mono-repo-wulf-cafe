"use client";

import { useState, useEffect } from "react";
import { X, QrCode } from "lucide-react";
import { CafeTable, TableStatus } from "@wulfcafe/shared";

interface TableFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any, withQR: boolean) => void;
  editData?: CafeTable;
}

type TableCategory = "I" | "S" | "O" | "G";

const CATEGORY_OPTIONS = [
  { value: "I", label: "I - Indoor" },
  { value: "S", label: "S - Semi-Outdoor" },
  { value: "O", label: "O - Outdoor" },
  { value: "G", label: "G - Gym" },
] as const;

export function TableFormModal({
  isOpen,
  onClose,
  onSubmit,
  editData,
}: TableFormModalProps) {
  const [formData, setFormData] = useState({
    category: "I" as TableCategory,
    number: "",
    seats: "",
    status: "AVAILABLE" as TableStatus,
  });
  const [createWithQR, setCreateWithQR] = useState(false);

  useEffect(() => {
    if (editData) {
      const label = editData.label || "";
      const category = label.charAt(0) as TableCategory;
      const number = label.substring(1);

      setFormData({
        category: ["I", "S", "O", "G"].includes(category) ? category : "I",
        number: number || "",
        seats: editData.seats?.toString() || "",
        status: editData.status || TableStatus.AVAILABLE,
      });
      setCreateWithQR(false);
    } else {
      setFormData({
        category: "I",
        number: "",
        seats: "",
        status: TableStatus.AVAILABLE,
      });
      setCreateWithQR(false);
    }
  }, [editData, isOpen]);

  const labelPreview = `${formData.category}${formData.number}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!/^\d+$/.test(formData.number)) {
      alert("Table number must contain only digits (0-9)");
      return;
    }

    onSubmit(
      {
        label: labelPreview,
        seats: parseInt(formData.seats),
        status: formData.status,
      },
      createWithQR
    );
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-gray-200 flex items-center justify-between flex-shrink-0">
          <h3 className="text-lg font-semibold text-gray-900">
            {editData ? "Edit Table" : "Add Table"}
          </h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-5">
            <div className="space-y-3">
              <label className="block text-sm font-medium text-gray-700">
                Table Label *
              </label>

              <div className="grid grid-cols-3 gap-2">
                <select
                  value={formData.category}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      category: e.target.value as TableCategory,
                    })
                  }
                  className="col-span-2 px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54] text-sm"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  required
                  value={formData.number}
                  onChange={(e) => {
                    const value = e.target.value.replace(/\D/g, "");
                    setFormData({ ...formData, number: value });
                  }}
                  className="col-span-1 px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54] text-sm"
                  placeholder="No."
                />
              </div>

              {formData.number && (
                <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <span className="text-xs font-medium text-blue-700">
                    Preview:
                  </span>
                  <span className="text-base font-bold text-blue-900">
                    {labelPreview}
                  </span>
                </div>
              )}

              <p className="text-xs text-gray-500">
                Format:{" "}
                <span className="font-mono font-semibold">
                  Category + Number
                </span>
                <br />
                Example: <span className="font-mono">I1, S01, O100, G13</span>
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Seats *
              </label>
              <input
                type="number"
                required
                min="1"
                max="20"
                value={formData.seats}
                onChange={(e) =>
                  setFormData({ ...formData, seats: e.target.value })
                }
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
                placeholder="Number of seats"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Status
              </label>
              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    status: e.target.value as TableStatus,
                  })
                }
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              >
                <option value="AVAILABLE">Available</option>
                <option value="OCCUPIED">Occupied</option>
                <option value="RESERVED">Reserved</option>
                <option value="MAINTENANCE">Maintenance</option>
              </select>
            </div>

            {!editData && (
              <div className="flex items-center gap-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <input
                  type="checkbox"
                  id="createWithQR"
                  checked={createWithQR}
                  onChange={(e) => setCreateWithQR(e.target.checked)}
                  className="w-4 h-4 text-[#c17f54] border-gray-300 rounded focus:ring-[#c17f54]"
                />
                <label
                  htmlFor="createWithQR"
                  className="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer"
                >
                  <QrCode className="w-4 h-4 text-blue-600" />
                  Generate QR Code automatically
                </label>
              </div>
            )}
          </div>

          <div className="p-6 border-t border-gray-200 flex gap-3 bg-white flex-shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2.5 bg-[#c17f54] text-white rounded-lg hover:bg-[#b57049] transition-colors font-medium"
            >
              {editData ? "Update" : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
