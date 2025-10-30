"use client";

import { useState } from "react";
import { Edit, Trash2, UserPlus, Search } from "lucide-react";
import { Pagination } from "../shared/Pagination";

interface StaffListProps {
  staffData: any[];
  onEdit: (staff: any) => void;
  onDelete: (staff: any) => void;
  onAdd: () => void;
}

export function StaffList({
  staffData,
  onEdit,
  onDelete,
  onAdd,
}: StaffListProps) {
  // ✅ Search & Pagination State
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const getStatusColor = (status: string) => {
    return status === "active"
      ? "bg-green-100 text-green-800"
      : "bg-gray-100 text-gray-800";
  };

  const formatDateTime = (dateTime: string) => {
    return new Date(dateTime).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // ✅ Filter data by search
  const filteredData = staffData.filter((staff) => {
    const searchLower = searchTerm.toLowerCase();
    return (
      (staff.name || staff.username)?.toLowerCase().includes(searchLower) ||
      staff.email?.toLowerCase().includes(searchLower) ||
      (staff.position || staff.role?.name)?.toLowerCase().includes(searchLower)
    );
  });

  // ✅ Calculate pagination
  const totalItems = filteredData.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentItems = filteredData.slice(startIndex, endIndex);

  // ✅ Reset to page 1 when search changes
  const handleSearchChange = (term: string) => {
    setSearchTerm(term);
    setCurrentPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Search & Add Button */}
      <div className="flex items-center gap-4">
        <div className="flex-1 relative">
          <Search className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search staff by name, email, or position..."
            value={searchTerm}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
          />
        </div>
        <button
          onClick={onAdd}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#c17f54] text-white rounded-lg hover:bg-[#b57049] transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          Add Staff
        </button>
      </div>

      {totalItems === 0 ? (
        <div className="text-center py-16">
          <p className="text-gray-600">
            {searchTerm ? "No staff members found" : "No staff members yet"}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                    Staff Member
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                    Position
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                    Status
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                    Join Date
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                    Last Login
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {currentItems.map((staff) => (
                  <tr
                    key={staff.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="py-4 px-4">
                      <div>
                        <p className="font-medium text-gray-900">
                          {staff.name || staff.username}
                        </p>
                        <p className="text-sm text-gray-600">{staff.email}</p>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <span className="text-sm font-medium text-gray-900">
                        {staff.position || staff.role?.name}
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(
                          staff.status ||
                            (staff.isActive ? "active" : "inactive")
                        )}`}
                      >
                        {staff.status ||
                          (staff.isActive ? "active" : "inactive")}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-sm text-gray-600">
                      {staff.joinDate
                        ? formatDateTime(staff.joinDate)
                        : formatDateTime(staff.createdAt)}
                    </td>
                    <td className="py-4 px-4 text-sm text-gray-600">
                      {staff.lastLogin ? formatDateTime(staff.lastLogin) : "-"}
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => onEdit(staff)}
                          className="p-2 text-[#c17f54] hover:bg-[#c17f54]/10 rounded-lg transition-colors"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onDelete(staff)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ✅ Pagination Component */}
          {totalPages > 1 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
            />
          )}
        </>
      )}
    </div>
  );
}
