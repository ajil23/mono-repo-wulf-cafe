"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Activity,
  TrendingUp,
  Table,
  Package,
  Users,
  DollarSign,
  Database,
  CreditCard,
  BarChart3,
  Clock,
  BookOpen,
  Utensils,
  Settings,
  LogOut,
  Grid3x3,
} from "lucide-react";
import { useStaffAuth } from "@/lib/hooks/useStaff";
import { StatsCard } from "./components/shared/StatsCard";
import { MenuList } from "./components/MenuManagement/MenuList";
import { MenuFormModal } from "./components/MenuManagement/MenuFormModal";
import { CategoryManagerModal } from "./components/MenuManagement/CategoryManagerModal";
import { StaffList } from "./components/StaffManagement/StaffList";
import { StaffFormModal } from "./components/StaffManagement/StaffFormModal";
import { RevenueChart } from "./components/RevenueReport/RevenueChart";
import { RevenueFilters } from "./components/RevenueReport/RevenueFilters";
import { StockList } from "./components/StockManagement/StockList";
import { StockFormModal } from "./components/StockManagement/StockFormModal";
import { StockAdjustmentModal } from "./components/StockManagement/StockAdjustmentModal";
import { StockTransactionList } from "./components/StockManagement/StockTransactionList";
import { StockTransactionFilters } from "./components/StockManagement/StockTransactionFilters";
import { TableList } from "./components/TableManagement/TableList";
import { TableFormModal } from "./components/TableManagement/TableFormModal";
import { QRCodeListModal } from "./components/TableManagement/QRCodeListModal";
import { QRImageModal } from "./components/TableManagement/QRImageModal";
import { GuestSessionList } from "./components/GuestSession/GuestSessionList";
import { useAdminDashboard } from "@/lib/hooks/useAdminDashboard";
import { useAdminSocket } from "@/lib/hooks/socket/useAdminSocket";
import { PaymentTransactionList } from "./components/PaymentTransactions/PaymentTransactionList";
import { PaymentTransactionFilters } from "./components/PaymentTransactions/PaymentTransactionFilters";
import { SearchBar } from "./components/shared/SearchBar";

type TabType =
  | "staff"
  | "menu"
  | "inventory"
  | "tables"
  | "revenue"
  | "stock-transactions"
  | "payment-transactions"
  | "guest-sessions";
type CategoryType = "master" | "realtime";

export default function AdminDashboard() {
  const router = useRouter();
  const { logout, isLoggingOut } = useStaffAuth();
  const [activeCategory, setActiveCategory] = useState<CategoryType>("master");
  const [activeTab, setActiveTab] = useState<TabType>("staff");
  const [searchTerm, setSearchTerm] = useState("");

  const handleLogout = async () => {
    if (confirm("Are you sure you want to logout?")) {
      try {
        await logout();
      } catch (error) {
        console.error("Logout error:", error);
      }
    }
  };

  const handleNavigateToStaff = () => {
    router.push("/staff/dashboard");
  };

  // Menu state
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [showMenuModal, setShowMenuModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingMenuItem, setEditingMenuItem] = useState<any>(null);

  // Staff state
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<any>(null);

  // Stock state
  const [showStockModal, setShowStockModal] = useState(false);
  const [showStockAdjustModal, setShowStockAdjustModal] = useState(false);
  const [editingStock, setEditingStock] = useState<any>(null);
  const [adjustingStock, setAdjustingStock] = useState<any>(null);

  // Stock Transaction state (realtime - server-side)
  const [stockTransactionFilters, setStockTransactionFilters] = useState<any>(
    {}
  );
  const [stockTransactionPage, setStockTransactionPage] = useState(1);

  // Table state
  const [showTableModal, setShowTableModal] = useState(false);
  const [showQRListModal, setShowQRListModal] = useState(false);
  const [showQRImageModal, setShowQRImageModal] = useState(false);
  const [editingTable, setEditingTable] = useState<any>(null);
  const [selectedQRCode, setSelectedQRCode] = useState<any>(null);
  const [selectedTableForQR, setSelectedTableForQR] = useState<any>(null);

  // Revenue state
  const [revenueDateFrom, setRevenueDateFrom] = useState("");
  const [revenueDateTo, setRevenueDateTo] = useState("");

  // Payment Transaction state (realtime - server-side)
  const [paymentFilters, setPaymentFilters] = useState<any>({});
  const [paymentTransactionPage, setPaymentTransactionPage] = useState(1);

  // Hooks
  const { isConnected } = useAdminSocket();
  const { staff, menu, inventory, tables, qrCodes, revenue } =
    useAdminDashboard();

  // Calculate revenue data with growth rate
  const revenueQuery = revenue.getRevenueData(revenueDateFrom, revenueDateTo);

  // ✅ ALWAYS call hook (never conditionally)
  const previousPeriodQuery = revenue.getPreviousPeriodData(
    revenueDateFrom,
    revenueDateTo
  );

  const revenueData = revenueQuery.data?.data
    ? revenue.calculateRevenue(revenueQuery.data.data)
    : [];
  const totalRevenue = revenueData.reduce((sum, day) => sum + day.revenue, 0);
  const totalOrders = revenueData.reduce((sum, day) => sum + day.orders, 0);
  const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  // ✅ Calculate growth rate (previousPeriodQuery always exists now)
  const previousRevenueData = previousPeriodQuery.data?.data
    ? revenue.calculateRevenue(previousPeriodQuery.data.data)
    : [];
  const previousRevenue = previousRevenueData.reduce(
    (sum, day) => sum + day.revenue,
    0
  );
  const growthRate = revenue.calculateGrowthRate(totalRevenue, previousRevenue);

  // Get payment transactions (✅ server-side pagination)
  const paymentTransactionsQuery = revenue.getPaymentTransactions(
    paymentFilters,
    paymentTransactionPage,
    10 // items per page
  );
  const paymentTransactions = paymentTransactionsQuery.data?.data || [];
  const paymentTotalPages = paymentTransactionsQuery.data?.totalPages || 1;
  const paymentTotal = paymentTransactionsQuery.data?.total || 0;

  // Get stock transactions (✅ server-side pagination)
  const stockTransactionsQuery = inventory.getStockTransactions(
    stockTransactionFilters,
    stockTransactionPage,
    10 // items per page
  );
  const stockTransactions = stockTransactionsQuery.data?.data || [];
  const stockTotalPages = stockTransactionsQuery.data?.totalPages || 1;
  const stockTotal = stockTransactionsQuery.data?.total || 0;
  // Convert categories to string array for MenuList
  const categoryNames = [
    "all",
    ...(Array.isArray(menu.categories)
      ? menu.categories.map((cat) => cat.name)
      : []),
  ];

  // Filter menu data
  const filteredMenuData = menu.menuItems.filter((item: any) => {
    const matchesSearch = item.name
      .toLowerCase()
      .includes(searchTerm.toLowerCase());
    const itemCategoryName =
      typeof item.category === "object" ? item.category?.name : item.category;
    const matchesCategory =
      selectedCategory === "all" || itemCategoryName === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Tab categories configuration
  const tabCategories = {
    realtime: {
      label: "Real-time Operations",
      description: "Live monitoring & frequent updates",
      icon: Activity,
      tabs: [
        {
          key: "stock-transactions" as const,
          label: "Stock Transactions",
          icon: BarChart3,
          description: "Inventory changes",
        },
        {
          key: "payment-transactions" as const,
          label: "Payment Transactions",
          icon: CreditCard,
          description: "Payment records",
        },
        {
          key: "guest-sessions" as const,
          label: "Guest Sessions",
          icon: Clock,
          description: "Active dining sessions",
        },
      ],
    },
    master: {
      label: "Master Data",
      description: "Configuration & settings",
      icon: Database,
      tabs: [
        {
          key: "staff" as const,
          label: "Staff Management",
          icon: Users,
          description: "Employee records",
        },
        {
          key: "menu" as const,
          label: "Menu Management",
          icon: Utensils,
          description: "Food & beverage catalog",
        },
        {
          key: "inventory" as const,
          label: "Inventory",
          icon: Package,
          description: "Ingredient management",
        },
        {
          key: "tables" as const,
          label: "Table Management",
          icon: Table,
          description: "Tables & QR codes",
        },
        {
          key: "revenue" as const,
          label: "Revenue",
          icon: TrendingUp,
          description: "Sales & financial reports",
        },
      ],
    },
  };

  // Handlers
  const handleMenuAdd = () => {
    setEditingMenuItem(null);
    setShowMenuModal(true);
  };

  const handleMenuEdit = async (item: any) => {
    try {
      const fullData = await menu.getMenuItemDetail(item.id);
      setEditingMenuItem(fullData);
      setShowMenuModal(true);
    } catch (error) {
      console.error("Failed to fetch menu item detail:", error);
    }
  };

  const handleMenuDelete = async (item: any) => {
    if (confirm(`Delete ${item.name}?`)) {
      await menu.deleteMenuItem(item.id);
    }
  };

  const handleMenuSubmit = async (menuData: any, ingredients: any[]) => {
    if (editingMenuItem) {
      // Update menu item data
      await menu.updateMenuItem({ id: editingMenuItem.id, data: menuData });

      // Replace ingredients: Delete all existing, then add new ones
      // First, remove all existing ingredients
      if (
        editingMenuItem.ingredients &&
        editingMenuItem.ingredients.length > 0
      ) {
        for (const ing of editingMenuItem.ingredients) {
          await menu.removeMenuIngredient({
            itemId: editingMenuItem.id,
            ingredientId: ing.id,
          });
        }
      }

      // Then add new ingredients
      if (ingredients.length > 0) {
        await menu.addMenuIngredients({
          itemId: editingMenuItem.id,
          ingredients,
        });
      }
    } else {
      // Create new menu item
      const newItem = await menu.createMenuItem(menuData);

      // Add ingredients if provided
      if (ingredients.length > 0 && newItem) {
        await menu.addMenuIngredients({
          itemId: (newItem as any).id,
          ingredients,
        });
      }
    }
    setShowMenuModal(false);
  };

  const handleCategoryAdd = async (name: string) => {
    const slug = name.toLowerCase().replace(/\s+/g, "-");
    await menu.createCategory({ name, slug });
  };

  const handleCategoryDelete = async (id: number, name: string) => {
    if (confirm(`Delete category "${name}"?`)) {
      await menu.deleteCategory(id);
    }
  };

  const handleCategoryUpdate = async (id: number, name: string) => {
    const slug = name.toLowerCase().replace(/\s+/g, "-");
    await menu.updateCategory({ id, name, slug });
  };

  const handleStaffAdd = () => {
    setEditingStaff(null);
    setShowStaffModal(true);
  };

  const handleStaffEdit = (staff: any) => {
    setEditingStaff(staff);
    setShowStaffModal(true);
  };

  const handleStaffDelete = async (staff: any) => {
    if (confirm(`Delete ${staff.username}?`)) {
      await staff.deleteStaff(staff.id);
    }
  };

  const handleStaffSubmit = async (data: any) => {
    if (editingStaff) {
      // Update existing staff
      await staff.updateStaff({ id: editingStaff.id, data });
    } else {
      // Create new staff
      await staff.createStaff(data);
    }
    setShowStaffModal(false);
    setEditingStaff(null); // Reset editing state
  };

  const handleStockAdd = () => {
    setEditingStock(null);
    setShowStockModal(true);
  };

  const handleStockEdit = (item: any) => {
    setEditingStock(item);
    setShowStockModal(true);
  };

  const handleStockDelete = async (item: any) => {
    if (confirm(`Delete ${item.name}?`)) {
      await inventory.deleteIngredient(item.id);
    }
  };

  const handleStockSubmit = async (data: any) => {
    if (editingStock) {
      await inventory.updateIngredient({ id: editingStock.id, data });
    } else {
      await inventory.createIngredient(data);
    }
    setShowStockModal(false);
  };

  const handleStockAdjust = (item: any) => {
    setAdjustingStock(item);
    setShowStockAdjustModal(true);
  };

  const handleStockAdjustSubmit = async (data: any) => {
    await inventory.adjustStock(data);
    setShowStockAdjustModal(false);
    setAdjustingStock(null);
  };

  const handleTableAdd = () => {
    setEditingTable(null);
    setShowTableModal(true);
  };

  const handleTableEdit = (table: any) => {
    setEditingTable(table);
    setShowTableModal(true);
  };

  const handleTableDelete = async (table: any) => {
    if (
      confirm(
        `Delete ${table.label}?\n\nThis will set the table to MAINTENANCE status.`
      )
    ) {
      await tables.deleteTable(table.id);
    }
  };

  const handleTableSubmit = async (data: any, withQR: boolean) => {
    if (editingTable) {
      // UPDATE MODE - mutation expect { id, data }
      await tables.updateTable({ id: editingTable.id, data });
    } else {
      // CREATE MODE
      if (withQR) {
        await tables.createTableWithQR(data);
      } else {
        await tables.createTable(data);
      }
    }
    setShowTableModal(false);
    setEditingTable(null); // reset editing state
  };

  const handleViewQR = (table: any) => {
    if (table.qrcode) {
      setSelectedQRCode(table.qrcode);
      setSelectedTableForQR(table);
      setShowQRImageModal(true);
    }
  };

  const handleAssignQR = (table: any) => {
    setSelectedTableForQR(table);
    setShowQRListModal(true);
  };

  const handleQRAssign = async (qrCodeId: number, tableId: number) => {
    await qrCodes.assignQR({ qrCodeId, tableId });
  };

  const handleQRUnassign = async (tableId: number) => {
    if (confirm("Unassign QR code from this table?")) {
      await qrCodes.unassignQR(tableId);
    }
  };

  const handleBatchCreateQR = async (count: number) => {
    await qrCodes.batchCreateQRCodes(count);
  };

  const handleRevenueFilter = (from: string, to: string) => {
    setRevenueDateFrom(from);
    setRevenueDateTo(to);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image
              src="/logo/wulflogo.png"
              alt="Wulf Logo"
              width={40}
              height={40}
              className="w-10 h-10"
            />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Admin Dashboard
              </h1>
              <p className="text-sm text-gray-600">
                Manage restaurant operations
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg ${
                isConnected
                  ? "bg-green-100 text-green-700"
                  : "bg-red-100 text-red-700"
              }`}
            >
              <div
                className={`w-2 h-2 rounded-full ${
                  isConnected ? "bg-green-500" : "bg-red-500"
                }`}
              />
              <span className="text-xs font-medium">
                {isConnected ? "Connected" : "Disconnected"}
              </span>
            </div>
            <div className="text-right">
              <p className="font-semibold text-gray-900">Admin User</p>
              <p className="text-sm text-gray-600">Super Administrator</p>
            </div>
            <button
              onClick={handleNavigateToStaff}
              className="flex items-center gap-2 px-3 py-2 bg-[#c17f54] hover:bg-[#b57049] text-white rounded-lg transition-colors"
            >
              <Grid3x3 className="w-4 h-4" />
              <span className="text-sm">Staff Dashboard</span>
            </button>
            <button
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="flex items-center gap-2 text-sm text-red-600 hover:text-red-800 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <StatsCard
            title="Active Staff"
            value={staff.staffList.length}
            subtitle="Total members"
            icon={Users}
            color="primary"
          />
          <StatsCard
            title="Menu Items"
            value={menu.menuItems.length}
            subtitle="Available items"
            icon={Package}
            color="success"
          />
          <StatsCard
            title="Low Stock Alert"
            value={inventory.lowStockAlerts.length}
            subtitle="Needs attention"
            icon={Activity}
            trend="down"
            trendValue="Requires action"
            color="danger"
          />
          <StatsCard
            title="Available Tables"
            value={`${
              tables.tableList.filter((t) => t.status === "AVAILABLE").length
            }/${tables.total}`}
            subtitle="Ready to seat"
            icon={Table}
            color="success"
          />
        </div>

        {/* Category Selector */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {Object.entries(tabCategories)
            .reverse()
            .map(([key, category]) => {
              const IconComponent = category.icon;
              const isActive = activeCategory === key;

              return (
                <button
                  key={key}
                  onClick={() => {
                    setActiveCategory(key as CategoryType);
                    setActiveTab(category.tabs[0].key);
                    setSearchTerm("");
                  }}
                  className={`p-6 rounded-xl border-2 transition-all text-left ${
                    isActive
                      ? "bg-[#c17f54] text-white border-[#c17f54] shadow-lg"
                      : "bg-white text-gray-700 border-gray-200 hover:border-[#c17f54] hover:shadow-md"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`p-3 rounded-lg ${
                        isActive ? "bg-white/20" : "bg-[#c17f54]/10"
                      }`}
                    >
                      <IconComponent
                        className={`w-6 h-6 ${
                          isActive ? "text-white" : "text-[#c17f54]"
                        }`}
                      />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-lg mb-1">
                        {category.label}
                      </h3>
                      <p
                        className={`text-sm ${
                          isActive ? "text-white/90" : "text-gray-600"
                        }`}
                      >
                        {category.description}
                      </p>
                      <div className="flex items-center gap-2 mt-3 flex-wrap">
                        {category.tabs.map((tab) => (
                          <span
                            key={tab.key}
                            className={`text-xs px-2 py-1 rounded ${
                              isActive
                                ? "bg-white/20 text-white"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {tab.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
        </div>

        {/* Main Content Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
          {/* Tabs Navigation */}
          <div className="border-b border-gray-200">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">
                {tabCategories[activeCategory].label}
              </h2>
              <p className="text-sm text-gray-600">
                {
                  tabCategories[activeCategory].tabs.find(
                    (t) => t.key === activeTab
                  )?.description
                }
              </p>
            </div>
            <nav className="flex overflow-x-auto">
              {tabCategories[activeCategory].tabs.map((tab) => {
                const IconComponent = tab.icon;
                return (
                  <button
                    key={tab.key}
                    onClick={() => {
                      setActiveTab(tab.key);
                      setSearchTerm("");
                    }}
                    className={`flex items-center gap-2 py-4 px-6 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${
                      activeTab === tab.key
                        ? "border-[#c17f54] text-[#c17f54] bg-[#c17f54]/5"
                        : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <IconComponent className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Tab Content */}
          <div className="p-6">
            {/* Staff Tab */}
            {activeTab === "staff" && (
              <StaffList
                staffData={staff.staffList}
                onEdit={handleStaffEdit}
                onDelete={handleStaffDelete}
                onAdd={handleStaffAdd}
              />
            )}

            {/* Menu Tab */}
            {activeTab === "menu" && (
              <div className="space-y-4">
                <MenuList
                  menuData={filteredMenuData}
                  categories={categoryNames}
                  selectedCategory={selectedCategory}
                  onCategoryChange={setSelectedCategory}
                  onEdit={handleMenuEdit}
                  onDelete={handleMenuDelete}
                  onAdd={handleMenuAdd}
                  searchTerm={searchTerm}
                  onSearchChange={setSearchTerm}
                  onManageCategories={() => setShowCategoryModal(true)}
                />
              </div>
            )}

            {/* Inventory Tab */}
            {activeTab === "inventory" && (
              <StockList
                stockData={inventory.ingredients}
                onEdit={handleStockEdit}
                onDelete={handleStockDelete}
                onAdd={handleStockAdd}
                onAdjust={handleStockAdjust}
              />
            )}

            {/* Tables Tab */}
            {activeTab === "tables" && (
              <div className="space-y-4">
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setShowQRListModal(true)}
                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Manage QR Codes
                  </button>
                </div>
                <TableList
                  tableData={tables.tableList}
                  onEdit={handleTableEdit}
                  onDelete={handleTableDelete}
                  onAdd={handleTableAdd}
                  onViewQR={handleViewQR}
                  onAssignQR={handleAssignQR}
                />
              </div>
            )}

            {/* Revenue Tab */}
            {activeTab === "revenue" && (
              <div className="space-y-6">
                <RevenueFilters 
                  onFilterChange={handleRevenueFilter}
                  revenueData={revenueData}
                  totalRevenue={totalRevenue}
                  totalOrders={totalOrders}
                  dateFrom={revenueDateFrom}
                  dateTo={revenueDateTo}
                />
                {revenueDateFrom && revenueDateTo ? (
                  <RevenueChart
                    revenueData={revenueData}
                    totalRevenue={totalRevenue}
                    totalOrders={totalOrders}
                    avgOrderValue={avgOrderValue}
                    growthRate={growthRate}
                  />
                ) : (
                  <div className="text-center py-16">
                    <DollarSign className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">
                      Select a date range to view revenue
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Stock Transactions Tab (Realtime) */}
            {activeTab === "stock-transactions" && (
              <div className="space-y-4">
                <StockTransactionFilters
                  onFilterChange={(filters) => {
                    setStockTransactionFilters(filters);
                    setStockTransactionPage(1); // Reset to page 1 on filter change
                  }}
                  availableIngredients={inventory.ingredients.map((ing) => ({
                    id: ing.id,
                    name: ing.name,
                  }))}
                />
                <StockTransactionList
                  transactions={stockTransactions}
                  totalPages={stockTotalPages}
                  currentPage={stockTransactionPage}
                  totalItems={stockTotal}
                  itemsPerPage={10}
                  onPageChange={setStockTransactionPage}
                />
              </div>
            )}

            {/* Payment Transactions Tab (Realtime) */}
            {activeTab === "payment-transactions" && (
              <div className="space-y-4">
                <PaymentTransactionFilters
                  onFilterChange={(filters) => {
                    setPaymentFilters(filters);
                    setPaymentTransactionPage(1); // Reset to page 1 on filter change
                  }}
                />
                <PaymentTransactionList
                  payments={paymentTransactions}
                  totalPages={paymentTotalPages}
                  currentPage={paymentTransactionPage}
                  totalItems={paymentTotal}
                  itemsPerPage={10}
                  onPageChange={setPaymentTransactionPage}
                />
              </div>
            )}

            {/* Guest Sessions Tab (Placeholder) */}
            {activeTab === "guest-sessions" && <GuestSessionList />}
          </div>
        </div>
      </div>

      {/* Modals */}
      <MenuFormModal
        isOpen={showMenuModal}
        onClose={() => setShowMenuModal(false)}
        onSubmit={handleMenuSubmit}
        editData={editingMenuItem}
        categories={categoryNames.filter((c) => c !== "all")}
        categoriesData={menu.categories}
        availableIngredients={menu.availableIngredients}
      />

      <CategoryManagerModal
        isOpen={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        categories={menu.categories}
        onAddCategory={handleCategoryAdd}
        onDeleteCategory={handleCategoryDelete}
        onUpdateCategory={handleCategoryUpdate}
      />

      <StaffFormModal
        isOpen={showStaffModal}
        onClose={() => setShowStaffModal(false)}
        onSubmit={handleStaffSubmit}
        editData={editingStaff}
      />

      <StockFormModal
        isOpen={showStockModal}
        onClose={() => setShowStockModal(false)}
        onSubmit={handleStockSubmit}
        editData={editingStock}
      />

      <StockAdjustmentModal
        isOpen={showStockAdjustModal}
        onClose={() => setShowStockAdjustModal(false)}
        onSubmit={handleStockAdjustSubmit}
        ingredient={adjustingStock}
      />

      <TableFormModal
        isOpen={showTableModal}
        onClose={() => setShowTableModal(false)}
        onSubmit={handleTableSubmit}
        editData={editingTable}
      />

      <QRCodeListModal
        isOpen={showQRListModal}
        onClose={() => setShowQRListModal(false)}
        qrCodes={qrCodes.qrCodeList}
        tables={tables.tableList}
        onAssign={handleQRAssign}
        onUnassign={handleQRUnassign}
        onViewQR={(qr) => {
          setSelectedQRCode(qr);
          setShowQRImageModal(true);
        }}
        onBatchCreate={handleBatchCreateQR}
      />

      <QRImageModal
        isOpen={showQRImageModal}
        onClose={() => setShowQRImageModal(false)}
        qrCode={selectedQRCode}
        tableName={selectedTableForQR?.label}
        onDownload={qrCodes.downloadQRImage}
      />
    </div>
  );
}
