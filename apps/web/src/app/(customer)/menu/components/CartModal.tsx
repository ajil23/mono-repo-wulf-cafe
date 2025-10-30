"use client";

import { useCartStore } from "@/lib/stores/cart.store";
import { formatCurrency } from "@/lib/utils/format";
import {
  X,
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  Edit3,
  Check,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface CartModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CartModal({ isOpen, onClose }: CartModalProps) {
  const router = useRouter();
  const {
    items,
    updateQuantity,
    removeItem,
    getTotalItems,
    getTotalPrice,
    updateNote,
  } = useCartStore();

  const [expandedNoteId, setExpandedNoteId] = useState<number | null>(null);
  const [noteInputs, setNoteInputs] = useState<Record<number, string>>({});

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      // Initialize note inputs from cart items
      const initialNotes: Record<number, string> = {};
      items.forEach((item) => {
        if (item.note) initialNotes[item.id] = item.note;
      });
      setNoteInputs(initialNotes);
    } else {
      document.body.style.overflow = "unset";
      setExpandedNoteId(null);
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen, items]);

  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const totalItems = getTotalItems();
  const totalPrice = getTotalPrice();

  const handleCheckout = () => {
    onClose();
    router.push("/checkout");
  };

  const handleToggleNote = (itemId: number) => {
    if (expandedNoteId === itemId) {
      setExpandedNoteId(null);
    } else {
      setExpandedNoteId(itemId);
    }
  };

  const handleNoteChange = (itemId: number, value: string) => {
    // Character limit: 100
    if (value.length <= 100) {
      setNoteInputs((prev) => ({ ...prev, [itemId]: value }));
    }
  };

  const handleSaveNote = (itemId: number) => {
    const note = noteInputs[itemId]?.trim() || "";
    updateNote(itemId, note);
    setExpandedNoteId(null);
  };

  const modalContent = (
    <>
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 animate-in fade-in duration-200"
        onClick={onClose}
      />

      <div
        className="
    fixed z-50
    bottom-0 left-0 right-0 w-full
    max-h-[85vh] flex flex-col
    bg-white rounded-t-3xl shadow-2xl
    animate-in slide-in-from-bottom duration-300

    sm:top-4 sm:right-4 sm:left-auto sm:bottom-auto
    sm:w-auto sm:max-w-2xl sm:max-h-[90vh]
    sm:rounded-3xl
    sm:animate-in sm:slide-in-from-top
  "
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-zinc-200 flex justify-between items-center bg-[#F9F2ED] flex-shrink-0 rounded-t-3xl sm:rounded-t-3xl">
          <div className="flex items-center gap-3">
            <ShoppingBag className="w-6 h-6 text-zinc-700" />
            <h2 className="text-xl sm:text-2xl font-bold text-zinc-900">
              Pesanan Saya
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-500 hover:text-zinc-700 p-2 hover:bg-white rounded-lg transition-colors"
            aria-label="Close cart"
          >
            <X className="h-6 w-6 sm:h-7 sm:w-7" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {items.length === 0 ? (
            <div className="text-center py-16">
              <div className="text-7xl mb-4">🛒</div>
              <p className="text-zinc-500 text-lg mb-2">Keranjang kosong</p>
              <p className="text-zinc-400 text-sm">Tambahkan menu favoritmu</p>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 p-4 rounded-xl bg-[#F9F2ED] hover:bg-[#EDD6C8] transition-colors"
                >
                  <div className="flex gap-4">
                    {item.image3dUrl ? (
                      <div className="w-20 h-20 flex-shrink-0 rounded-lg overflow-hidden bg-white relative">
                        <Image
                          src={item.image3dUrl}
                          alt={item.name}
                          fill
                          className="object-cover"
                          sizes="80px"
                          loading="lazy"
                          quality={80}
                          style={{ objectFit: "cover" }}
                        />
                      </div>
                    ) : (
                      <div className="w-20 h-20 flex items-center justify-center bg-zinc-100 rounded-lg">
                        <span className="text-zinc-400 text-sm">No Image</span>
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-zinc-900 text-base truncate">
                        {item.name}
                      </h3>
                      <p className="text-sm text-zinc-600 mt-1">
                        {formatCurrency(Number(item.price))}
                      </p>

                      <div className="flex items-center gap-2 mt-3">
                        <div className="flex items-center border border-zinc-300 rounded-full bg-white flex-shrink-0">
                          <button
                            onClick={() =>
                              updateQuantity(item.id, item.quantity - 1)
                            }
                            className="w-8 h-8 flex items-center justify-center text-zinc-700 hover:bg-zinc-100 rounded-l-full transition-colors active:scale-95"
                            aria-label={`Kurangi ${item.name}`}
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="px-3 font-bold text-zinc-900 min-w-[2rem] text-center text-sm">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() =>
                              updateQuantity(item.id, item.quantity + 1)
                            }
                            className="w-8 h-8 flex items-center justify-center text-zinc-700 hover:bg-zinc-100 rounded-r-full transition-colors active:scale-95"
                            aria-label={`Tambah ${item.name}`}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex gap-1">
                          <button
                            onClick={() => handleToggleNote(item.id)}
                            className={`p-2 rounded-lg transition-colors flex-shrink-0 active:scale-95 ${
                              item.note || expandedNoteId === item.id
                                ? "bg-[#C67C4E] text-white"
                                : "text-zinc-600 hover:bg-white"
                            }`}
                            aria-label="Tambah catatan"
                            title="Tambah catatan"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => removeItem(item.id)}
                            className="text-red-500 hover:text-red-700 p-2 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0 active:scale-95"
                            aria-label={`Hapus ${item.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <div className="text-[#C67C4E] font-bold text-base">
                        {formatCurrency(Number(item.price) * item.quantity)}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Note Section */}
                  {expandedNoteId === item.id && (
                    <div className="animate-in slide-in-from-top duration-200">
                      <div className="bg-white rounded-lg p-3 border border-zinc-200">
                        <label className="text-xs font-medium text-zinc-700 mb-2 block">
                          Catatan Item (Opsional)
                        </label>
                        <textarea
                          value={noteInputs[item.id] || ""}
                          onChange={(e) =>
                            handleNoteChange(item.id, e.target.value)
                          }
                          placeholder="Contoh: Gula 50%, Es sedikit"
                          className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:ring-2 focus:ring-[#C67C4E] focus:border-transparent resize-none"
                          rows={2}
                          maxLength={100}
                        />
                        <div className="flex justify-between items-center mt-2">
                          <span className="text-xs text-zinc-500">
                            {(noteInputs[item.id] || "").length}/100
                          </span>
                          <button
                            onClick={() => handleSaveNote(item.id)}
                            className="flex items-center gap-1 bg-[#C67C4E] text-white px-3 py-1.5 rounded-lg hover:bg-[#A0633E] transition-colors text-xs font-medium"
                          >
                            <Check className="w-3 h-3" />
                            Simpan
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Show existing note when collapsed */}
                  {item.note && expandedNoteId !== item.id && (
                    <div className="text-xs text-zinc-600 bg-white px-3 py-2 rounded-lg border border-zinc-200">
                      <span className="font-medium">Note:</span> {item.note}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-zinc-200 bg-white flex-shrink-0 rounded-b-3xl sm:rounded-b-3xl">
            <div className="flex justify-between items-center mb-4">
              <div>
                <span className="text-zinc-600 text-sm">
                  Total ({totalItems} item)
                </span>
                <div className="font-bold text-[#C67C4E] text-2xl">
                  {formatCurrency(totalPrice)}
                </div>
              </div>
            </div>
            <button
              onClick={handleCheckout}
              className="w-full bg-[#C67C4E] hover:bg-[#A0633E] text-white font-bold py-4 rounded-xl transition-all duration-200 shadow-lg hover:shadow-xl text-base active:scale-95"
            >
              Lanjut ke Checkout
            </button>
          </div>
        )}
      </div>
    </>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : null;
}
