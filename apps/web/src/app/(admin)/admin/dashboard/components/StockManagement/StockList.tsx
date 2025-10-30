"use client";

import { useState } from "react";
import {
  Edit,
  Trash2,
  Plus,
  TrendingDown,
  AlertCircle,
  Search,
} from "lucide-react";
import { Pagination } from "../shared/Pagination";

interface StockListProps {
  stockData: any[];
  onEdit: (item: any) => void;
  onDelete: (item: any) => void;
  onAdd: () => void;
  onAdjust: (item: any) => void;
}

export function StockList({
  stockData,
  onEdit,
  onDelete,
  onAdd,
  onAdjust,
}: StockListProps) {
  // ✅ Search & Pagination State
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const getStatusColor = (status: string) => {
    const colors = {
      adequate: "bg-green-100 text-green-800",
      low: "bg-yellow-100 text-yellow-800",
      "out-of-stock": "bg-red-100 text-red-800",
      AVAILABLE: "bg-green-100 text-green-800",
      LOW_STOCK: "bg-yellow-100 text-yellow-800",
      OUT_OF_STOCK: "bg-red-100 text-red-800",
    };
    return colors[status as keyof typeof colors] || "bg-gray-100 text-gray-800";
  };

  // ✅ Filter data by search
  const filteredData = stockData.filter((item) => {
    const searchLower = searchTerm.toLowerCase();
    return (
      item.name?.toLowerCase().includes(searchLower) ||
      item.unit?.toLowerCase().includes(searchLower) ||
      item.currentStock?.toString().includes(searchLower)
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
            placeholder="Search ingredients by name, unit, or stock..."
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
          Add Ingredient
        </button>
      </div>

      {totalItems === 0 ? (
        <div className="text-center py-16">
          <p className="text-gray-600">
            {searchTerm ? "No ingredients found" : "No ingredients yet"}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                    Ingredient
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                    Current Stock
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                    Min Stock
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                    Status
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {currentItems.map((item) => {
                  const status = item.stockStatus || item.status;
                  const isLowStock = status === "low" || status === "LOW_STOCK";
                  const isOutOfStock =
                    status === "out-of-stock" || status === "OUT_OF_STOCK";

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-gray-900">
                            {item.name}
                          </p>
                          {(isLowStock || isOutOfStock) && (
                            <AlertCircle
                              className={`w-4 h-4 ${
                                isOutOfStock
                                  ? "text-red-500"
                                  : "text-yellow-500"
                              }`}
                            />
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-sm font-bold text-gray-900">
                          {item.currentStock} {item.unit}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-sm text-gray-600">
                          {item.minStock || item.lowStockAlert || 0} {item.unit}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(
                            status
                          )}`}
                        >
                          {status?.replace("-", " ").replace("_", " ")}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => onAdjust(item)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Adjust Stock"
                          >
                            <TrendingDown className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onEdit(item)}
                            className="p-2 text-[#c17f54] hover:bg-[#c17f54]/10 rounded-lg transition-colors"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onDelete(item)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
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
