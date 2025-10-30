"use client";

import { useState, useEffect } from "react";
import { X, Plus, Trash2, Image, Zap, Code } from "lucide-react";

interface IngredientSelection {
  ingredientId: number;
  name: string;
  qty: number;
  unit: string;
}

interface NutritionData {
  calories?: string | number;
  protein?: string;
  carbs?: string;
  fat?: string;
  [key: string]: any;
}

interface MenuFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (
    menuData: any,
    ingredients: Array<{ ingredientId: number; qty: number }>
  ) => void;
  editData?: any;
  categories: string[];
  categoriesData: Array<{ id: number; name: string; slug: string }>;
  availableIngredients: Array<{ id: number; name: string; unit: string }>;
}

export function MenuFormModal({
  isOpen,
  onClose,
  onSubmit,
  editData,
  categories,
  categoriesData,
  availableIngredients,
}: MenuFormModalProps) {
  // ===== FORM STATE =====
  const [formData, setFormData] = useState({
    name: "",
    category: "",
    price: "",
    description: "",
    estimatedPrepMinutes: "",
    image3dUrl: "",
    videoUrl: "", // ← NEW
  });

  // ===== NUTRITION STATE (HYBRID APPROACH) =====
  const [nutritionMode, setNutritionMode] = useState<"basic" | "advanced">(
    "basic"
  );

  // Basic mode fields
  const [nutritionBasic, setNutritionBasic] = useState({
    calories: "",
    protein: "",
    carbs: "",
    fat: "",
  });

  // Advanced mode JSON
  const [nutritionJson, setNutritionJson] = useState("");
  const [nutritionJsonError, setNutritionJsonError] = useState("");

  // ===== INGREDIENTS STATE =====
  const [selectedIngredients, setSelectedIngredients] = useState<
    IngredientSelection[]
  >([]);
  const [currentIngredient, setCurrentIngredient] = useState<
    number | undefined
  >();
  const [currentQty, setCurrentQty] = useState("");
  const [editingIngredientId, setEditingIngredientId] = useState<number | null>(
    null
  );
  const [editingQty, setEditingQty] = useState("");

  // ===== INITIALIZE FORM =====
  useEffect(() => {
    console.log("🔍 Full editData:", editData);

    if (editData) {
      setFormData({
        name: editData.name || "",
        category:
          typeof editData.category === "object"
            ? editData.category?.name
            : editData.category || "",
        price: editData.price?.toString() || "",
        description: editData.description || "",
        estimatedPrepMinutes: editData.estimatedPrepMinutes?.toString() || "",
        image3dUrl: editData.image3dUrl || "",
        videoUrl: editData.videoUrl || "", // ← NEW
      });

      // Load nutrition data
      if (editData.nutrition) {
        const nutritionData =
          typeof editData.nutrition === "string"
            ? JSON.parse(editData.nutrition)
            : editData.nutrition;

        // Populate basic fields
        setNutritionBasic({
          calories: nutritionData.calories?.toString() || "",
          protein: nutritionData.protein || "",
          carbs: nutritionData.carbs || "",
          fat: nutritionData.fat || "",
        });

        // Set JSON mode if there are custom fields
        const hasCustomFields = Object.keys(nutritionData).some(
          (key) => !["calories", "protein", "carbs", "fat"].includes(key)
        );

        if (hasCustomFields) {
          setNutritionMode("advanced");
          setNutritionJson(JSON.stringify(nutritionData, null, 2));
        }
      }

      // Load existing ingredients
      if (editData.ingredients && Array.isArray(editData.ingredients)) {
        console.log("🔍 editData.ingredients:", editData.ingredients);
        const existingIngredients = editData.ingredients.map((ing: any) => {
          console.log("🔍 Processing ingredient:", ing);
          return {
            ingredientId: ing.id,
            name: ing.name,
            qty: ing.qty,
            unit: ing.unit,
          };
        });
        console.log("🔍 existingIngredients result:", existingIngredients);
        setSelectedIngredients(existingIngredients);
      } else {
        console.log(
          "❌ No ingredients found or not array:",
          editData.ingredients
        );
      }
    } else {
      // Reset form
      setFormData({
        name: "",
        category: "",
        price: "",
        description: "",
        estimatedPrepMinutes: "",
        image3dUrl: "",
        videoUrl: "",
      });
      setNutritionBasic({ calories: "", protein: "", carbs: "", fat: "" });
      setNutritionJson("");
      setNutritionMode("basic");
      setSelectedIngredients([]);
    }

    setCurrentIngredient(undefined);
    setCurrentQty("");
    setNutritionJsonError("");
  }, [editData, isOpen]);

  // ===== NUTRITION MODE TOGGLE =====
  const handleNutritionModeToggle = () => {
    if (nutritionMode === "basic") {
      // Switch to advanced: Convert basic fields to JSON
      const jsonData: NutritionData = {};
      if (nutritionBasic.calories) jsonData.calories = nutritionBasic.calories;
      if (nutritionBasic.protein) jsonData.protein = nutritionBasic.protein;
      if (nutritionBasic.carbs) jsonData.carbs = nutritionBasic.carbs;
      if (nutritionBasic.fat) jsonData.fat = nutritionBasic.fat;

      setNutritionJson(JSON.stringify(jsonData, null, 2));
      setNutritionMode("advanced");
      setNutritionJsonError("");
    } else {
      // Switch to basic: Parse JSON to fields
      try {
        const parsed = JSON.parse(nutritionJson || "{}");
        setNutritionBasic({
          calories: parsed.calories?.toString() || "",
          protein: parsed.protein || "",
          carbs: parsed.carbs || "",
          fat: parsed.fat || "",
        });
        setNutritionMode("basic");
        setNutritionJsonError("");
      } catch (error) {
        setNutritionJsonError(
          "Invalid JSON. Please fix before switching modes."
        );
      }
    }
  };

  // ===== NUTRITION JSON VALIDATION =====
  const validateNutritionJson = (jsonString: string): boolean => {
    if (!jsonString.trim()) {
      setNutritionJsonError("");
      return true; // Empty is valid
    }

    try {
      const parsed = JSON.parse(jsonString);

      if (typeof parsed !== "object" || Array.isArray(parsed)) {
        setNutritionJsonError("Nutrition must be a JSON object, not array");
        return false;
      }

      // Check size
      if (jsonString.length > 5000) {
        setNutritionJsonError("Nutrition data too large (max 5KB)");
        return false;
      }

      setNutritionJsonError("");
      return true;
    } catch (error) {
      setNutritionJsonError("Invalid JSON format");
      return false;
    }
  };

  // ===== HANDLE NUTRITION JSON CHANGE =====
  const handleNutritionJsonChange = (value: string) => {
    setNutritionJson(value);
    validateNutritionJson(value);
  };

  // ===== INGREDIENT MANAGEMENT =====
  const handleAddIngredient = () => {
    if (!currentIngredient || !currentQty || parseFloat(currentQty) <= 0)
      return;

    const ingredient = availableIngredients.find(
      (ing) => ing.id === currentIngredient
    );
    if (!ingredient) return;

    const exists = selectedIngredients.find(
      (ing) => ing.ingredientId === currentIngredient
    );
    if (exists) return;

    setSelectedIngredients([
      ...selectedIngredients,
      {
        ingredientId: ingredient.id,
        name: ingredient.name,
        qty: parseFloat(currentQty),
        unit: ingredient.unit,
      },
    ]);

    setCurrentIngredient(undefined);
    setCurrentQty("");
  };

  const handleRemoveIngredient = (ingredientId: number) => {
    setSelectedIngredients(
      selectedIngredients.filter((ing) => ing.ingredientId !== ingredientId)
    );
  };

  const handleEditIngredient = (ingredientId: number, currentQty: number) => {
    setEditingIngredientId(ingredientId);
    setEditingQty(currentQty.toString());
  };

  const handleSaveIngredientQty = (ingredientId: number) => {
    const qty = parseFloat(editingQty);
    if (isNaN(qty) || qty <= 0) {
      return;
    }

    setSelectedIngredients(
      selectedIngredients.map((ing) =>
        ing.ingredientId === ingredientId ? { ...ing, qty } : ing
      )
    );
    setEditingIngredientId(null);
    setEditingQty("");
  };

  const handleCancelEdit = () => {
    setEditingIngredientId(null);
    setEditingQty("");
  };

  // ===== FORM SUBMIT =====
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validate price is a valid number
    const priceValue = parseFloat(formData.price);
    if (isNaN(priceValue) || priceValue < 0) {
      alert("Please enter a valid price");
      return;
    }

    // Validate nutrition in advanced mode
    if (nutritionMode === "advanced" && nutritionJson.trim()) {
      if (!validateNutritionJson(nutritionJson)) {
        return; // Stop if invalid JSON
      }
    }

    // Find categoryId
    const selectedCategory = categoriesData.find(
      (cat) => cat.name === formData.category
    );

    // Prepare nutrition data
    let nutritionData: NutritionData | null = null;

    if (nutritionMode === "basic") {
      // Build from basic fields
      const hasData =
        nutritionBasic.calories ||
        nutritionBasic.protein ||
        nutritionBasic.carbs ||
        nutritionBasic.fat;

      if (hasData) {
        nutritionData = {};
        if (nutritionBasic.calories)
          nutritionData.calories = nutritionBasic.calories;
        if (nutritionBasic.protein)
          nutritionData.protein = nutritionBasic.protein;
        if (nutritionBasic.carbs) nutritionData.carbs = nutritionBasic.carbs;
        if (nutritionBasic.fat) nutritionData.fat = nutritionBasic.fat;
      }
    } else {
      // Parse from JSON
      if (nutritionJson.trim()) {
        try {
          nutritionData = JSON.parse(nutritionJson);
        } catch (error) {
          // This shouldn't happen due to validation, but just in case
          alert("Invalid JSON in nutrition field");
          return;
        }
      }
    }

    // Prepare menu data
    const menuData = {
      name: formData.name,
      price: parseFloat(formData.price) || 0,
      categoryId: selectedCategory?.id,
      description: formData.description || undefined,
      estimatedPrepMinutes: formData.estimatedPrepMinutes
        ? parseInt(formData.estimatedPrepMinutes)
        : undefined,
      image3dUrl: formData.image3dUrl || undefined,
      videoUrl: formData.videoUrl || undefined, // ← NEW
      nutrition: nutritionData, // ← NEW
    };

    // Prepare ingredients
    const ingredients = selectedIngredients.map((ing) => ({
      ingredientId: ing.ingredientId,
      qty: ing.qty,
    }));

    onSubmit(menuData, ingredients);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">
            {editData ? "Edit Menu Item" : "Add New Menu Item"}
          </h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-6 max-h-[calc(90vh-140px)] overflow-y-auto"
        >
          {/* Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Menu Name *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
                placeholder="e.g., Caramel Latte"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Category *
              </label>
              <select
                required
                value={formData.category}
                onChange={(e) =>
                  setFormData({ ...formData, category: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              >
                <option value="">Select Category</option>
                {categories
                  .filter((cat) => cat !== "all")
                  .map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Price (IDR) *
              </label>
              <input
                type="number"
                required
                min="0"
                step="any"
                value={formData.price}
                onChange={(e) =>
                  setFormData({ ...formData, price: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
                placeholder="25000"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Prep Time (minutes)
              </label>
              <input
                type="number"
                min="0"
                value={formData.estimatedPrepMinutes}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    estimatedPrepMinutes: e.target.value,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
                placeholder="5"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              placeholder="Describe your menu item..."
            />
          </div>

          {/* Media URLs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <Image className="w-4 h-4 inline mr-1" />
                3D Image URL
              </label>
              <input
                type="url"
                value={formData.image3dUrl}
                onChange={(e) =>
                  setFormData({ ...formData, image3dUrl: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
                placeholder="https://cdn.example.com/image.png"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                🎥 Video URL (YouTube/Publitio)
              </label>
              <input
                type="url"
                value={formData.videoUrl}
                onChange={(e) =>
                  setFormData({ ...formData, videoUrl: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
                placeholder="https://youtube.com/watch?v=..."
              />
              <p className="text-xs text-gray-500 mt-1">
                Supports: YouTube, Vimeo, Publitio, or direct MP4 URL
              </p>
            </div>
          </div>

          {/* Nutrition Info - HYBRID MODE */}
          <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
            <div className="flex items-center justify-between mb-4">
              <label className="text-sm font-medium text-gray-700">
                Nutrition Information
              </label>
              <button
                type="button"
                onClick={handleNutritionModeToggle}
                className="flex items-center gap-2 px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                {nutritionMode === "basic" ? (
                  <>
                    <Code className="w-4 h-4" />
                    Advanced Mode
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4" />
                    Basic Mode
                  </>
                )}
              </button>
            </div>

            {/* BASIC MODE */}
            {nutritionMode === "basic" && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">
                    Calories
                  </label>
                  <input
                    type="text"
                    value={nutritionBasic.calories}
                    onChange={(e) =>
                      setNutritionBasic({
                        ...nutritionBasic,
                        calories: e.target.value,
                      })
                    }
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
                    placeholder="250"
                  />
                  <span className="text-xs text-gray-500">kcal</span>
                </div>

                <div>
                  <label className="block text-xs text-gray-600 mb-1">
                    Protein
                  </label>
                  <input
                    type="text"
                    value={nutritionBasic.protein}
                    onChange={(e) =>
                      setNutritionBasic({
                        ...nutritionBasic,
                        protein: e.target.value,
                      })
                    }
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
                    placeholder="15g"
                  />
                  <span className="text-xs text-gray-500">gram</span>
                </div>

                <div>
                  <label className="block text-xs text-gray-600 mb-1">
                    Carbs
                  </label>
                  <input
                    type="text"
                    value={nutritionBasic.carbs}
                    onChange={(e) =>
                      setNutritionBasic({
                        ...nutritionBasic,
                        carbs: e.target.value,
                      })
                    }
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
                    placeholder="30g"
                  />
                  <span className="text-xs text-gray-500">gram</span>
                </div>

                <div>
                  <label className="block text-xs text-gray-600 mb-1">
                    Fat
                  </label>
                  <input
                    type="text"
                    value={nutritionBasic.fat}
                    onChange={(e) =>
                      setNutritionBasic({
                        ...nutritionBasic,
                        fat: e.target.value,
                      })
                    }
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
                    placeholder="10g"
                  />
                  <span className="text-xs text-gray-500">gram</span>
                </div>
              </div>
            )}

            {/* ADVANCED MODE */}
            {nutritionMode === "advanced" && (
              <div>
                <textarea
                  value={nutritionJson}
                  onChange={(e) => handleNutritionJsonChange(e.target.value)}
                  rows={8}
                  className={`w-full px-3 py-2 font-mono text-sm border rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54] ${
                    nutritionJsonError
                      ? "border-red-500 bg-red-50"
                      : "border-gray-300"
                  }`}
                  placeholder={`{
  "calories": "250",
  "protein": "15g",
  "carbs": "30g",
  "fat": "10g",
  "fiber": "5g",
  "sodium": "300mg"
}`}
                />
                {nutritionJsonError && (
                  <p className="text-sm text-red-600 mt-2 flex items-center gap-1">
                    <span>⚠️</span>
                    {nutritionJsonError}
                  </p>
                )}
                <p className="text-xs text-gray-500 mt-2">
                  💡 Tip: Add custom fields like fiber, sodium, sugar, etc. in
                  JSON format
                </p>
              </div>
            )}
          </div>

          {/* Ingredients */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Ingredients
            </label>

            {/* Add Ingredient */}
            <div className="flex gap-2 mb-4">
              <select
                value={currentIngredient || ""}
                onChange={(e) => setCurrentIngredient(Number(e.target.value))}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              >
                <option value="">Select Ingredient</option>
                {availableIngredients.map((ing) => (
                  <option key={ing.id} value={ing.id}>
                    {ing.name} ({ing.unit})
                  </option>
                ))}
              </select>

              <input
                type="number"
                value={currentQty}
                onChange={(e) => setCurrentQty(e.target.value)}
                placeholder="Qty"
                min="0"
                step="0.1"
                className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
              />

              <button
                type="button"
                onClick={handleAddIngredient}
                className="px-4 py-2 bg-[#c17f54] text-white rounded-lg hover:bg-[#b57049] transition-colors"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>

            {/* Selected Ingredients */}
            {selectedIngredients.length > 0 && (
              <div className="space-y-2">
                {selectedIngredients.map((ing) => (
                  <div
                    key={ing.ingredientId}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200"
                  >
                    {editingIngredientId === ing.ingredientId ? (
                      // Edit Mode
                      <>
                        <div className="flex items-center gap-2 flex-1">
                          <span className="text-sm text-gray-900">
                            {ing.name} -
                          </span>
                          <input
                            type="number"
                            value={editingQty}
                            onChange={(e) => setEditingQty(e.target.value)}
                            min="0"
                            step="0.1"
                            className="w-20 px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
                            autoFocus
                          />
                          <span className="text-sm text-gray-900">
                            {ing.unit}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleSaveIngredientQty(ing.ingredientId)
                            }
                            className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors"
                            title="Save"
                          >
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M5 13l4 4L19 7"
                              />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={handleCancelEdit}
                            className="p-1.5 text-gray-600 hover:bg-gray-100 rounded transition-colors"
                            title="Cancel"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    ) : (
                      // View Mode
                      <>
                        <span className="text-sm text-gray-900">
                          {ing.name} - {ing.qty} {ing.unit}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleEditIngredient(ing.ingredientId, ing.qty)
                            }
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                            title="Edit quantity"
                          >
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                              />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveIngredient(ing.ingredientId)
                            }
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                            title="Remove ingredient"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Submit Buttons */}
          <div className="flex gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={nutritionMode === "advanced" && !!nutritionJsonError}
              className="flex-1 px-4 py-2 bg-[#c17f54] text-white rounded-lg hover:bg-[#b57049] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {editData ? "Update Menu" : "Add Menu"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
