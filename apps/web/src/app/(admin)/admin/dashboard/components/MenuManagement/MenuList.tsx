"use client";

import { useState } from "react";
import { Utensils, Edit, Trash2, Plus, Search, FolderPlus } from "lucide-react";
import { Pagination } from "../shared/Pagination";
import Image from "next/image";

interface MenuListProps {
  menuData: any[];
  categories: string[];
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  onEdit: (item: any) => void;
  onDelete: (item: any) => void;
  onAdd: () => void;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  onManageCategories: () => void; // NEW: Open category manager
}

export function MenuList({
  menuData,
  categories,
  selectedCategory,
  onCategoryChange,
  onEdit,
  onDelete,
  onAdd,
  searchTerm,
  onSearchChange,
  onManageCategories,
}: MenuListProps) {
  // Client-side Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 9; // 3x3 grid

  const getStatusColor = (status: string) => {
    return status === "available"
      ? "bg-green-100 text-green-800"
      : "bg-red-100 text-red-800";
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  // Calculate pagination
  const totalItems = menuData.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentItems = menuData.slice(startIndex, endIndex);

  // Reset to page 1 when filters change
  const handleCategoryChange = (category: string) => {
    setCurrentPage(1);
    onCategoryChange(category);
  };

  const handleSearchChange = (term: string) => {
    setCurrentPage(1);
    onSearchChange(term);
  };

  return (
    <div className="space-y-4">
      {/* Category Filter + Add Category Button */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {categories.map((category) => (
          <button
            key={category}
            onClick={() => handleCategoryChange(category)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              selectedCategory === category
                ? "bg-[#c17f54] text-white shadow-md"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            {category === "all" ? "All Categories" : category}
          </button>
        ))}

        {/* Add Category Button - Inline */}
        <button
          onClick={onManageCategories}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap bg-white border-2 border-dashed border-[#c17f54] text-[#c17f54] hover:bg-[#c17f54]/5"
          title="Manage Categories"
        >
          <FolderPlus className="w-4 h-4" />
          <span>Manage</span>
        </button>
      </div>

      {/* Search & Add Button */}
      <div className="flex items-center gap-4">
        <div className="flex-1 relative">
          <Search className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search menu items..."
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
          Add Menu
        </button>
      </div>

      {/* Menu Grid */}
      {totalItems === 0 ? (
        <div className="text-center py-16">
          <p className="text-gray-600">No menu items found</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {currentItems.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-lg border-2 border-gray-200 hover:shadow-lg transition-all overflow-hidden"
              >
                {item.image3dUrl ? (
                  <div className="w-full h-48 relative">
                    <Image
                      src={item.image3dUrl}
                      alt={item.name}
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    />
                  </div>
                ) : (
                  <div className="aspect-video bg-gradient-to-br from-[#c17f54]/10 to-[#c17f54]/20 flex items-center justify-center">
                    <Utensils className="w-12 h-12 text-[#c17f54]" />
                  </div>
                )}
                <div className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h4 className="font-bold text-gray-900">{item.name}</h4>
                      <p className="text-xs text-gray-600 mt-1">
                        {item.ingredients?.join(", ")}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(
                        item.status
                      )}`}
                    >
                      {item.status === "out-of-stock" ? "Out" : "Available"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-3">
                    <div>
                      <span className="text-lg font-bold text-gray-900">
                        {formatCurrency(item.price)}
                      </span>
                      <span className="ml-2 text-xs px-2 py-1 rounded-full bg-[#c17f54]/10 text-[#c17f54]">
                        {typeof item.category === "object"
                          ? item.category.name
                          : item.category}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-3 pt-3 border-t border-gray-200">
                    <button
                      onClick={() => onEdit(item)}
                      className="flex-1 py-2 text-[#c17f54] bg-[#c17f54]/10 rounded-lg hover:bg-[#c17f54]/20 transition-colors text-sm font-medium"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => onDelete(item)}
                      className="flex-1 py-2 text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors text-sm font-medium"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination Component */}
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
