"use client";

import { useState, useEffect } from "react";
import { X } from "lucide-react";

interface StaffFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => void;
  editData?: any;
}

const ROLES = [
  { id: 1, name: "ADMIN" },
  { id: 2, name: "HEADCHEF" },
  { id: 3, name: "CHEF" },
  { id: 4, name: "CASHIER" },
  { id: 5, name: "WAITER" },
];

export function StaffFormModal({
  isOpen,
  onClose,
  onSubmit,
  editData,
}: StaffFormModalProps) {
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    roleId: "",
  });

  useEffect(() => {
    if (editData) {
      setFormData({
        username: editData.username || "",
        email: editData.email || "",
        password: "",
        roleId:
          editData.role?.id?.toString() || editData.roleId?.toString() || "",
      });
    } else {
      setFormData({
        username: "",
        email: "",
        password: "",
        roleId: "",
      });
    }
  }, [editData, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Prepare data for submission
    const submitData: any = {
      username: formData.username,
      email: formData.email,
      roleId: parseInt(formData.roleId),
    };

    // Only include password if it's provided (for new staff or password change)
    if (formData.password) {
      submitData.password = formData.password;
    }

    onSubmit({
      ...submitData,
      id: editData?.id, // Include ID for update operations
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
            {editData ? "Edit Staff" : "Add Staff"}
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
              Username *
            </label>
            <input
              type="text"
              required
              value={formData.username}
              onChange={(e) =>
                setFormData({ ...formData, username: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email *
            </label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) =>
                setFormData({ ...formData, email: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Password {editData ? "(leave blank to keep current)" : "*"}
            </label>
            <input
              type="password"
              required={!editData}
              value={formData.password}
              onChange={(e) =>
                setFormData({ ...formData, password: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              placeholder={
                editData ? "Enter new password" : "Minimum 8 characters"
              }
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Role *
            </label>
            <select
              required
              value={formData.roleId}
              onChange={(e) =>
                setFormData({ ...formData, roleId: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
            >
              <option value="">Select Role</option>
              {ROLES.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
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
