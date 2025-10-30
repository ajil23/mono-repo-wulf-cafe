"use client";

import { useState } from "react";
import {
  Edit,
  Trash2,
  Plus,
  QrCode,
  Users,
  AlertCircle,
  Search,
} from "lucide-react";
import { CafeTable } from "@wulfcafe/shared";
import { Pagination } from "../shared/Pagination";

interface TableListProps {
  tableData: CafeTable[];
  onEdit: (item: CafeTable) => void;
  onDelete: (item: CafeTable) => void;
  onAdd: () => void;
  onViewQR: (item: CafeTable) => void;
  onAssignQR: (item: CafeTable) => void;
}

export function TableList({
  tableData,
  onEdit,
  onDelete,
  onAdd,
  onViewQR,
  onAssignQR,
}: TableListProps) {
  // ✅ Search & Pagination State
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 9; // 3x3 grid

  const getStatusColor = (status?: string) => {
    const colors = {
      AVAILABLE: "bg-green-100 text-green-800",
      OCCUPIED: "bg-red-100 text-red-800",
      RESERVED: "bg-yellow-100 text-yellow-800",
      MAINTENANCE: "bg-gray-100 text-gray-800",
    };
    return colors[status as keyof typeof colors] || "bg-gray-100 text-gray-800";
  };

  // ✅ Filter data by search
  const filteredData = tableData.filter((table) => {
    const searchLower = searchTerm.toLowerCase();
    return (
      table.label?.toLowerCase().includes(searchLower) ||
      table.status?.toLowerCase().includes(searchLower) ||
      table.seats?.toString().includes(searchLower)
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
            placeholder="Search tables by label, status, or seats..."
            value={searchTerm}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
          />
        </div>
        <button
          onClick={onAdd}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#c17f54] text-white rounded-lg hover:bg-[#b57049] transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Table
        </button>
      </div>

      {totalItems === 0 ? (
        <div className="text-center py-16">
          <p className="text-gray-600">
            {searchTerm ? "No tables found" : "No tables yet"}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {currentItems.map((table) => {
              const hasQR = !!table.qrcode;
              const hasActiveOrder = !!table.activeOrder;

              return (
                <div
                  key={table.id}
                  className="bg-white rounded-lg border-2 border-gray-200 hover:shadow-lg transition-all p-4"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-lg text-gray-900">
                        {table.label}
                      </h4>
                      {hasActiveOrder && (
                        <AlertCircle className="w-4 h-4 text-orange-500" />
                      )}
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(
                        table.status
                      )}`}
                    >
                      {table.status || "AVAILABLE"}
                    </span>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Users className="w-4 h-4" />
                      <span>{table.seats} seats</span>
                    </div>

                    {hasQR ? (
                      <div className="flex items-center gap-2 text-sm text-green-600">
                        <QrCode className="w-4 h-4" />
                        <span>QR Code assigned</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-sm text-gray-400">
                        <QrCode className="w-4 h-4" />
                        <span>No QR Code</span>
                      </div>
                    )}

                    {hasActiveOrder && (
                      <div className="p-2 bg-orange-50 rounded text-xs">
                        <p className="font-medium text-orange-800">
                          Active Order #{table.activeOrder!.id}
                        </p>
                        <p className="text-orange-600">
                          {table.activeOrder!.itemsCount || 0} items
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2">
                    {hasQR ? (
                      <button
                        onClick={() => onViewQR(table)}
                        className="flex-1 py-2 text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors text-sm font-medium"
                      >
                        View QR
                      </button>
                    ) : (
                      <button
                        onClick={() => onAssignQR(table)}
                        className="flex-1 py-2 text-green-600 bg-green-50 rounded-lg hover:bg-green-100 transition-colors text-sm font-medium"
                      >
                        Assign QR
                      </button>
                    )}
                    <button
                      onClick={() => onEdit(table)}
                      className="p-2 text-[#c17f54] bg-[#c17f54]/10 rounded-lg hover:bg-[#c17f54]/20 transition-colors"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onDelete(table)}
                      className="p-2 text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
                      disabled={hasActiveOrder}
                      title={
                        hasActiveOrder
                          ? "Cannot delete table with active order"
                          : "Delete table"
                      }
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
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
