"use client";

import { useState } from "react";
import {
  X,
  Plus,
  Trash2,
  Edit2,
  Check,
  XCircle,
  AlertTriangle,
} from "lucide-react";

interface Category {
  id: number;
  name: string;
  slug: string;
}

interface CategoryManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  onAddCategory: (name: string, slug: string) => Promise<void>;
  onUpdateCategory: (id: number, name: string, slug: string) => Promise<void>;
  onDeleteCategory: (id: number, name: string) => Promise<void>;
}

export function CategoryManagerModal({
  isOpen,
  onClose,
  categories,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
}: CategoryManagerModalProps) {
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategorySlug, setNewCategorySlug] = useState("");

  // Edit mode state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");

  // Loading states
  const [isAdding, setIsAdding] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Auto-generate slug from name
  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-");
  };

  const handleAdd = async () => {
    const trimmedName = newCategoryName.trim();
    const trimmedSlug = newCategorySlug.trim() || generateSlug(trimmedName);

    if (!trimmedName) return;

    setIsAdding(true);
    try {
      await onAddCategory(trimmedName, trimmedSlug);
      setNewCategoryName("");
      setNewCategorySlug("");
    } catch (error) {
      console.error("Failed to add category:", error);
    } finally {
      setIsAdding(false);
    }
  };

  const handleStartEdit = (category: Category) => {
    setEditingId(category.id);
    setEditName(category.name);
    setEditSlug(category.slug);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditName("");
    setEditSlug("");
  };

  const handleSaveEdit = async (categoryId: number) => {
    const trimmedName = editName.trim();
    const trimmedSlug = editSlug.trim();

    if (!trimmedName || !trimmedSlug) return;

    setIsUpdating(true);
    try {
      await onUpdateCategory(categoryId, trimmedName, trimmedSlug);
      setEditingId(null);
      setEditName("");
      setEditSlug("");
    } catch (error) {
      console.error("Failed to update category:", error);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDelete = async (categoryId: number, categoryName: string) => {
    if (!confirm(`Are you sure you want to delete "${categoryName}"?`)) {
      return;
    }

    setDeletingId(categoryId);
    try {
      await onDeleteCategory(categoryId, categoryName);
    } catch (error) {
      console.error("Failed to delete category:", error);
    } finally {
      setDeletingId(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">
              Manage Categories
            </h3>
            <p className="text-sm text-gray-600 mt-1">
              Add, edit, or delete menu categories
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
          {/* Category List */}
          <div className="space-y-2">
            {categories.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No categories yet. Add one below!
              </div>
            ) : (
              categories.map((category) => (
                <div
                  key={category.id}
                  className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-200"
                >
                  {/* Edit Mode */}
                  {editingId === category.id ? (
                    <>
                      <div className="flex-1 space-y-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Category name"
                          className="w-full px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54] text-sm"
                          disabled={isUpdating}
                        />
                        <input
                          type="text"
                          value={editSlug}
                          onChange={(e) => setEditSlug(e.target.value)}
                          placeholder="category-slug"
                          className="w-full px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54] text-sm font-mono"
                          disabled={isUpdating}
                        />
                      </div>
                      <div className="flex gap-1">
                        <button
                          onClick={() => handleSaveEdit(category.id)}
                          disabled={
                            isUpdating || !editName.trim() || !editSlug.trim()
                          }
                          className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors disabled:opacity-50"
                          title="Save"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={handleCancelEdit}
                          disabled={isUpdating}
                          className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
                          title="Cancel"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* View Mode */}
                      <div className="flex-1">
                        <p className="font-medium text-gray-900">
                          {category.name}
                        </p>
                        <p className="text-xs text-gray-500 font-mono">
                          {category.slug}
                        </p>
                      </div>
                      <div className="flex gap-1">
                        <button
                          onClick={() => handleStartEdit(category)}
                          disabled={editingId !== null || deletingId !== null}
                          className="p-2 text-[#c17f54] hover:bg-[#c17f54]/10 rounded-lg transition-colors disabled:opacity-50"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() =>
                            handleDelete(category.id, category.name)
                          }
                          disabled={
                            editingId !== null || deletingId === category.id
                          }
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                          title="Delete"
                        >
                          {deletingId === category.id ? (
                            <div className="w-4 h-4 border-2 border-red-600/30 border-t-red-600 rounded-full animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Add New Category */}
          <div className="pt-4 border-t border-gray-200 space-y-3">
            <h4 className="text-sm font-semibold text-gray-900">
              Add New Category
            </h4>
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Category name (e.g., Coffee)"
                value={newCategoryName}
                onChange={(e) => {
                  setNewCategoryName(e.target.value);
                  // Auto-generate slug as user types
                  if (!newCategorySlug) {
                    setNewCategorySlug(generateSlug(e.target.value));
                  }
                }}
                onKeyPress={(e) => e.key === "Enter" && handleAdd()}
                disabled={isAdding}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              />
              <input
                type="text"
                placeholder="Slug (e.g., coffee)"
                value={newCategorySlug}
                onChange={(e) => setNewCategorySlug(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && handleAdd()}
                disabled={isAdding}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54] font-mono text-sm"
              />
            </div>
            <button
              onClick={handleAdd}
              disabled={!newCategoryName.trim() || isAdding}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-[#c17f54] text-white rounded-lg hover:bg-[#b57049] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAdding ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Adding...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Add Category</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
