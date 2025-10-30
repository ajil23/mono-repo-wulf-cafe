"use client";

import { useState } from "react";
import { Search, Plus, Minus, Utensils, Edit2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils/format";
import type { MenuItem } from "@wulfcafe/shared";
import type { CashierCartItem } from "@/lib/stores/cashierOrder.store";

interface MenuSelectorProps {
  menuItems: MenuItem[];
  cartItems: CashierCartItem[];
  onAddItem: (item: MenuItem, quantity: number) => void;
  onUpdateQuantity: (itemId: number, quantity: number) => void;
  onUpdateNote?: (itemId: number, note: string) => void;
  categories: string[];
  isLoading?: boolean;
}

export default function MenuSelector({
  menuItems,
  cartItems,
  onAddItem,
  onUpdateQuantity,
  onUpdateNote,
  categories,
  isLoading = false,
}: MenuSelectorProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedItemForNote, setSelectedItemForNote] =
    useState<MenuItem | null>(null);
  const [noteInput, setNoteInput] = useState("");

  const filteredMenu = menuItems.filter((item) => {
    const matchesSearch = item.name
      .toLowerCase()
      .includes(searchTerm.toLowerCase());

    // Fix: Proper category filter logic
    const matchesCategory =
      selectedCategory === "All" || (item as any).category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const getItemQuantity = (itemId: number) => {
    const cartItem = cartItems.find((ci) => ci.menuItem.id === itemId);
    return cartItem ? cartItem.quantity : 0;
  };

  const handleAddItem = (item: MenuItem) => {
    setSelectedItemForNote(item);
    setNoteInput("");
  };

  const confirmAddItem = () => {
    if (!selectedItemForNote) return;

    onAddItem(selectedItemForNote, 1);
    if (noteInput && onUpdateNote) {
      onUpdateNote(selectedItemForNote.id, noteInput);
    }

    setSelectedItemForNote(null);
    setNoteInput("");
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/3"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-40 bg-gray-200 rounded-xl"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
      <h3 className="text-xl font-bold text-gray-900 mb-6">Pilih Menu</h3>

      {/* Search and Filter */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="flex-1 relative">
          <Search className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari menu..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54] text-black transition-all"
          />
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {categories.map((category) => (
          <button
            key={category}
            onClick={() => setSelectedCategory(category)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              selectedCategory === category
                ? "bg-[#c17f54] text-white shadow-md"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {/* Menu Items Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-96 overflow-y-auto">
        {filteredMenu.map((item) => {
          const quantity = getItemQuantity(item.id);

          return (
            <div
              key={item.id}
              className="border border-gray-200 rounded-xl p-4 hover:shadow-md transition-all"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <h4 className="font-bold text-gray-900 text-lg mb-1">
                    {item.name}
                  </h4>
                  {item.description && (
                    <p className="text-sm text-gray-500 mb-2 line-clamp-2">
                      {item.description}
                    </p>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#c17f54] text-lg">
                      {formatCurrency(item.price)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Quantity Controls */}
              <div className="flex items-center justify-between mt-3">
                {quantity > 0 ? (
                  <div className="flex items-center gap-3 flex-1">
                    <button
                      onClick={() => onUpdateQuantity(item.id, quantity - 1)}
                      className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="font-bold text-gray-900 min-w-8 text-center text-lg">
                      {quantity}
                    </span>
                    <button
                      onClick={() => onUpdateQuantity(item.id, quantity + 1)}
                      className="p-2 bg-green-100 text-green-600 rounded-lg hover:bg-green-200 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    {onUpdateNote && (
                      <button
                        onClick={() => {
                          setSelectedItemForNote(item);
                          const cartItem = cartItems.find(
                            (ci) => ci.menuItem.id === item.id
                          );
                          setNoteInput(cartItem?.note || "");
                        }}
                        className="p-2 bg-blue-100 text-blue-600 rounded-lg hover:bg-blue-200 transition-colors ml-auto"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    onClick={() => handleAddItem(item)}
                    className="flex-1 bg-[#c17f54] text-white py-2 px-4 rounded-lg hover:bg-[#b57049] transition-colors font-medium"
                  >
                    Tambah
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty State */}
      {filteredMenu.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          <Utensils className="w-12 h-12 mx-auto mb-3 text-gray-400" />
          <p className="font-medium">Menu tidak ditemukan</p>
        </div>
      )}

      {/* Note Modal */}
      {selectedItemForNote && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6">
            <h4 className="text-lg font-bold text-gray-900 mb-4">
              Catatan untuk {selectedItemForNote.name}
            </h4>

            <textarea
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Contoh: Tidak pedas, extra sambal, dll"
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54] text-black"
            />

            <div className="flex gap-3 mt-4">
              <button
                onClick={() => {
                  setSelectedItemForNote(null);
                  setNoteInput("");
                }}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Batal
              </button>
              <button
                onClick={confirmAddItem}
                className="flex-1 px-4 py-2 bg-[#c17f54] text-white rounded-lg hover:bg-[#b57049] transition-colors font-medium"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
