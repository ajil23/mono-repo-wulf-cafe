"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { staffApi } from "../api/staff.api";
import { inventoryApi } from "../api/inventory.api";
import { tableApi } from "../api/table.api";
import {
  Payment,
  PaymentStatus,
  type ChangePasswordData,
  type CreateStaffData,
  type CreateTableDTO,
  type AssignQRCodeDTO,
  PaymentMethod,
} from "@wulfcafe/shared";
import menuApi from "../api/menu.api";
import paymentApi from "../api/payment.api";

// ===============================================
// MAIN HOOK - Nested by Domain
// ===============================================

export function useAdminDashboard() {
  const staff = useAdminStaff();
  const menu = useAdminMenu();
  const inventory = useAdminInventory();
  const tables = useAdminTables();
  const qrCodes = useAdminQRCodes();
  const revenue = useAdminRevenue();

  return {
    staff,
    menu,
    inventory,
    tables,
    qrCodes,
    revenue,
  };
}

// ===============================================
// STAFF MANAGEMENT
// ===============================================

function useAdminStaff() {
  const queryClient = useQueryClient();

  const { data: staffList, isLoading } = useQuery({
    queryKey: ["staff", "list"],
    queryFn: () => staffApi.getAllStaff({ page: 1, limit: 100 }),
  });

  const createMutation = useMutation({
    mutationFn: (data: CreateStaffData) => staffApi.createStaff(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      toast.success("Staff created successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to create staff");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => staffApi.deleteStaff(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      toast.success("Staff deleted successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to delete staff");
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: (data: ChangePasswordData) => staffApi.changePassword(data),
    onSuccess: () => {
      toast.success("Password changed successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to change password");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<CreateStaffData> }) => staffApi.updateStaff(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      toast.success("Staff updated successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to update staff");
    },
  });

  return {
    staffList: staffList?.data || [],
    isLoading,
    createStaff: createMutation.mutateAsync,
    updateStaff: updateMutation.mutateAsync,
    deleteStaff: deleteMutation.mutateAsync,
    changePassword: changePasswordMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}

// ===============================================
// MENU MANAGEMENT (with Ingredient Integration)
// ===============================================

function useAdminMenu() {
  const queryClient = useQueryClient();

  // Get all menu items
  const { data: menuItems, isLoading } = useQuery({
    queryKey: ["menu", "items", "all"],
    queryFn: () => menuApi.getAllMenuItems({ page: 1, limit: 100 }),
  });

  // Get all categories
  const { data: categories } = useQuery({
    queryKey: ["menu", "categories"],
    queryFn: () => menuApi.getAllCategories(),
  });

  // ✨ NEW: Get menu item detail (with ingredients) - for editing
  const getMenuItemDetail = async (itemId: number) => {
    return await menuApi.getMenuItemDetail(itemId);
  };

  // Get available ingredients for selection
  const { data: availableIngredients } = useQuery({
    queryKey: ["inventory", "ingredients", "available"],
    queryFn: () => inventoryApi.getAllIngredients({ page: 1, limit: 1000 }),
  });

  // Create menu item
  const createMutation = useMutation({
    mutationFn: menuApi.createMenuItem,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menu"] });
      toast.success("Menu item created successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to create menu item");
    },
  });

  // Update menu item
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      menuApi.updateMenuItem(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menu"] });
      toast.success("Menu item updated successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to update menu item");
    },
  });

  // Delete menu item
  const deleteMutation = useMutation({
    mutationFn: (id: number) => menuApi.deleteMenuItem(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menu"] });
      toast.success("Menu item deleted successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to delete menu item");
    },
  });

  // Add ingredients to menu item
  const addIngredientsMutation = useMutation({
    mutationFn: ({
      itemId,
      ingredients,
    }: {
      itemId: number;
      ingredients: Array<{ ingredientId: number; qty: number }>;
    }) => menuApi.addMenuItemIngredients(itemId, ingredients),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menu"] });
      toast.success("Ingredients added successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to add ingredients");
    },
  });

  // Remove ingredient from menu item
  const removeIngredientMutation = useMutation({
    mutationFn: ({
      itemId,
      ingredientId,
    }: {
      itemId: number;
      ingredientId: number;
    }) => menuApi.removeMenuItemIngredient(itemId, ingredientId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menu"] });
      toast.success("Ingredient removed successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to remove ingredient");
    },
  });

  // Create category
  const createCategoryMutation = useMutation({
    mutationFn: (data: { name: string; slug: string }) =>
      menuApi.createCategory(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menu", "categories"] });
      toast.success("Category created successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to create category");
    },
  });

  // Update category
  const updateCategoryMutation = useMutation({
    mutationFn: ({
      id,
      name,
      slug,
    }: {
      id: number;
      name: string;
      slug: string;
    }) => menuApi.updateCategory(id, { name, slug }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menu", "categories"] });
      toast.success("Category updated successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to update category");
    },
  });

  // Delete category
  const deleteCategoryMutation = useMutation({
    mutationFn: (id: number) => menuApi.deleteCategory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menu", "categories"] });
      toast.success("Category deleted successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to delete category");
    },
  });

  return {
    menuItems: menuItems?.data || [],
    categories: categories || [],
    availableIngredients: availableIngredients?.data || [],
    isLoading,
    getMenuItemDetail, // ✨ NEW: Export this function
    createMenuItem: createMutation.mutateAsync,
    updateMenuItem: updateMutation.mutateAsync,
    deleteMenuItem: deleteMutation.mutateAsync,
    addMenuIngredients: addIngredientsMutation.mutateAsync,
    removeMenuIngredient: removeIngredientMutation.mutateAsync,
    createCategory: createCategoryMutation.mutateAsync,
    updateCategory: updateCategoryMutation.mutateAsync,
    deleteCategory: deleteCategoryMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}

// ===============================================
// INVENTORY MANAGEMENT (Master Data Only)
// ===============================================

function useAdminInventory() {
  const queryClient = useQueryClient();

  // Get all ingredients
  const { data: ingredients, isLoading } = useQuery({
    queryKey: ["inventory", "ingredients"],
    queryFn: () => inventoryApi.getAllIngredients({ page: 1, limit: 100 }),
  });

  // Get low stock alerts
  const { data: lowStockAlerts } = useQuery({
    queryKey: ["inventory", "low-stock"],
    queryFn: () => inventoryApi.getLowStockAlerts(),
  });

  // Get all stock transactions (for realtime segment)
  const { data: transactions } = useQuery({
    queryKey: ["inventory", "transactions"],
    queryFn: () => inventoryApi.getAllTransactions({ page: 1, limit: 100 }),
  });

  // ✅ NEW: Get stock transactions with server-side pagination & filters
  const getStockTransactions = (
    filters?: {
      ingredientId?: number;
      dateFrom?: string;
      dateTo?: string;
      reasonContains?: string;
      changeType?: "IN" | "OUT" | "ALL";
      staffId?: number;
    },
    page: number = 1,
    limit: number = 10
  ) => {
    return useQuery({
      queryKey: [
        "inventory",
        "transactions",
        "paginated",
        filters,
        page,
        limit,
      ],
      queryFn: () =>
        inventoryApi.getAllTransactions({
          ...filters,
          page,
          limit,
        }),
      staleTime: 0,
      refetchOnMount: true,
    });
  };

  // Create ingredient
  const createMutation = useMutation({
    mutationFn: inventoryApi.createIngredient,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      toast.success("Ingredient created successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to create ingredient");
    },
  });

  // Update ingredient
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      inventoryApi.updateIngredient(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      toast.success("Ingredient updated successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to update ingredient");
    },
  });

  // Delete ingredient
  const deleteMutation = useMutation({
    mutationFn: (id: number) => inventoryApi.deleteIngredient(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      toast.success("Ingredient deleted successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to delete ingredient");
    },
  });

  // Adjust stock
  const adjustStockMutation = useMutation({
    mutationFn: inventoryApi.adjustStock,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["stock", "transactions"] });
      toast.success("Stock adjusted successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to adjust stock");
    },
  });

  return {
    ingredients: ingredients?.data || [],
    lowStockAlerts: lowStockAlerts || [],
    transactions: transactions?.data || [],
    getStockTransactions, // ✅ NEW: For server-side pagination
    isLoading,
    createIngredient: createMutation.mutateAsync,
    updateIngredient: updateMutation.mutateAsync,
    deleteIngredient: deleteMutation.mutateAsync,
    adjustStock: adjustStockMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}

// ===============================================
// TABLE MANAGEMENT
// ===============================================

function useAdminTables() {
  const queryClient = useQueryClient();

  // Get all tables with pagination
  const { data: tableList, isLoading } = useQuery({
    queryKey: ["tables", "list"],
    queryFn: () => tableApi.getAllTables({ page: 1, limit: 100 }),
  });

  // Create table only
  const createTableMutation = useMutation({
    mutationFn: (data: CreateTableDTO) => tableApi.createTableOnly(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tables"] });
      toast.success("Table created successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to create table");
    },
  });

  // Create table with QR
  const createTableWithQRMutation = useMutation({
    mutationFn: (data: CreateTableDTO) => tableApi.createTableWithQR(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tables"] });
      queryClient.invalidateQueries({ queryKey: ["qrcodes"] });
      toast.success("Table and QR code created successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to create table with QR");
    },
  });

  // Update table (placeholder)
  const updateTableMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      tableApi.updateTable(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tables"] });
      toast.success("Table updated successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to update table");
    },
  });

  // Delete table (placeholder)
  const deleteTableMutation = useMutation({
    mutationFn: (id: number) => tableApi.deleteTable(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tables"] });
      toast.success("Table deleted successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to delete table");
    },
  });

  // Cleanup tables
  const cleanupTablesMutation = useMutation({
    mutationFn: ({
      tableIds,
      staffId,
    }: {
      tableIds: number[];
      staffId: number;
    }) => tableApi.cleanupTables(tableIds, staffId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tables"] });
      toast.success("Tables cleaned up successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to cleanup tables");
    },
  });

  return {
    tableList: tableList?.data || [],
    total: tableList?.total || 0,
    isLoading,
    createTable: createTableMutation.mutateAsync,
    createTableWithQR: createTableWithQRMutation.mutateAsync,
    updateTable: updateTableMutation.mutateAsync,
    deleteTable: deleteTableMutation.mutateAsync,
    cleanupTables: cleanupTablesMutation.mutateAsync,
    isCreating: createTableMutation.isPending,
    isUpdating: updateTableMutation.isPending,
    isDeleting: deleteTableMutation.isPending,
  };
}

// ===============================================
// QR CODE MANAGEMENT
// ===============================================

function useAdminQRCodes() {
  const queryClient = useQueryClient();

  // Get all QR codes
  const { data: qrCodeList, isLoading } = useQuery({
    queryKey: ["qrcodes", "list"],
    queryFn: () =>
      tableApi.getAllQRCodes({ page: 1, limit: 100, includeAssigned: true }),
  });

  // Get unassigned QR codes
  const { data: unassignedQRCodes } = useQuery({
    queryKey: ["qrcodes", "unassigned"],
    queryFn: () => tableApi.getUnassignedQRCodes(50),
  });

  // Batch create QR codes
  const batchCreateMutation = useMutation({
    mutationFn: (count: number) => tableApi.batchCreateQRCodes(count),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["qrcodes"] });
      toast.success("QR codes created successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to create QR codes");
    },
  });

  // Assign QR to table
  const assignQRMutation = useMutation({
    mutationFn: (data: AssignQRCodeDTO) => tableApi.assignQRToTable(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["qrcodes"] });
      queryClient.invalidateQueries({ queryKey: ["tables"] });
      toast.success("QR code assigned to table");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to assign QR code");
    },
  });

  // Unassign QR from table
  const unassignQRMutation = useMutation({
    mutationFn: (tableId: number) => tableApi.unassignQRFromTable(tableId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["qrcodes"] });
      queryClient.invalidateQueries({ queryKey: ["tables"] });
      toast.success("QR code unassigned from table");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to unassign QR code");
    },
  });

  // Regenerate QR image
  const regenerateQRMutation = useMutation({
    mutationFn: (qrCodeId: number) => tableApi.regenerateQRImage(qrCodeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["qrcodes"] });
      toast.success("QR code image regenerated");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to regenerate QR image");
    },
  });

  return {
    qrCodeList: qrCodeList?.data || [],
    unassignedQRCodes: unassignedQRCodes || [],
    total: qrCodeList?.total || 0,
    isLoading,
    batchCreateQRCodes: batchCreateMutation.mutateAsync,
    assignQR: assignQRMutation.mutateAsync,
    unassignQR: unassignQRMutation.mutateAsync,
    regenerateQR: regenerateQRMutation.mutateAsync,
    downloadQRImage: tableApi.downloadQRImage,
    isCreating: batchCreateMutation.isPending,
    isAssigning: assignQRMutation.isPending,
  };
}

// ===============================================
// REVENUE REPORTS
// ===============================================

function useAdminRevenue() {
  // Get payments within date range (SUCCESS only, with orderId)
  const getRevenueData = (dateFrom?: string, dateTo?: string) => {
    return useQuery({
      queryKey: ["revenue", dateFrom, dateTo],
      queryFn: () =>
        paymentApi.getPaymentsWithFilters({
          status: PaymentStatus.SUCCESS,
          dateFrom,
          dateTo,
          page: 1,
          limit: 1000,
        }),
      enabled: !!dateFrom && !!dateTo,
    });
  };

  // ✅ NEW: Get previous period data for growth calculation
  const getPreviousPeriodData = (dateFrom?: string, dateTo?: string) => {
    // Calculate previous period dates (always, but disable query if no dates)
    let prevFromStr = "";
    let prevToStr = "";

    if (dateFrom && dateTo) {
      const from = new Date(dateFrom);
      const to = new Date(dateTo);
      const periodLengthMs = to.getTime() - from.getTime();

      // Calculate previous period dates
      const prevTo = new Date(from.getTime() - 1); // Day before current period
      const prevFrom = new Date(prevTo.getTime() - periodLengthMs);

      prevFromStr = prevFrom.toISOString().split("T")[0];
      prevToStr = prevTo.toISOString().split("T")[0];
    }

    // ✅ ALWAYS call useQuery (never conditionally)
    return useQuery({
      queryKey: ["revenue", "previous", prevFromStr, prevToStr],
      queryFn: () =>
        paymentApi.getPaymentsWithFilters({
          status: PaymentStatus.SUCCESS,
          dateFrom: prevFromStr,
          dateTo: prevToStr,
          page: 1,
          limit: 1000,
        }),
      enabled: !!dateFrom && !!dateTo, // Only fetch when dates exist
    });
  };

  // Get all payments for transaction tab (with filters)
  const getPaymentTransactions = (
    filters?: {
      status?: PaymentStatus;
      method?: PaymentMethod;
      dateFrom?: string;
      dateTo?: string;
    },
    page: number = 1,
    limit: number = 10
  ) => {
    return useQuery({
      queryKey: ["payments", "transactions", filters, page, limit],
      queryFn: () =>
        paymentApi.getPaymentsWithFilters({
          ...filters,
          page,
          limit,
        }),
      staleTime: 0,
      refetchOnMount: true,
    });
  };

  // Calculate revenue metrics
  const calculateRevenue = (payments: Payment[]) => {
    const dailyRevenue = new Map<
      string,
      {
        date: string;
        revenue: number;
        orders: number;
        cash: number;
        qris: number;
        creditCard: number;
      }
    >();

    payments
      .filter((payment) => payment.orderId)
      .forEach((payment) => {
        const date = new Date(payment.createdAt).toISOString().split("T")[0];
        const existing = dailyRevenue.get(date) || {
          date,
          revenue: 0,
          orders: 0,
          cash: 0,
          qris: 0,
          creditCard: 0,
        };

        dailyRevenue.set(date, {
          ...existing,
          revenue: existing.revenue + Number(payment.amount),
          orders: existing.orders + 1,
          cash:
            payment.method === "CASH"
              ? existing.cash + Number(payment.amount)
              : existing.cash,
          creditCard:
            payment.method === "GATEWAY"
              ? existing.creditCard + Number(payment.amount)
              : existing.creditCard,
        });
      });

    return Array.from(dailyRevenue.values());
  };

  // ✅ NEW: Calculate growth rate
  const calculateGrowthRate = (
    currentRevenue: number,
    previousRevenue: number
  ): number => {
    if (previousRevenue === 0) {
      return currentRevenue > 0 ? 100 : 0; // If no previous revenue, show 100% if current exists
    }

    const growth = ((currentRevenue - previousRevenue) / previousRevenue) * 100;
    return Math.round(growth * 10) / 10; // Round to 1 decimal place
  };

  return {
    getRevenueData,
    getPreviousPeriodData,
    getPaymentTransactions,
    calculateRevenue,
    calculateGrowthRate,
  };
}
