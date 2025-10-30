"use client";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { orderApi } from "@/lib/api/order.api";
import { useStaffOrderSocket } from "@/lib/hooks/socket/useStaffOrderSocket";
import { useStaffAuth } from "../../../../lib/hooks/useStaff";
import { Order, OrderStatus } from "@wulfcafe/shared";
import { XCircle } from "lucide-react";

// Components
import OrderHeader from "./components/OrderHeader";
import OrderFilters from "./components/OrderFilters";
import OrderGrid from "./components/OrderGrid";
import OrderModal from "./components/OrderModal";
import Pagination from "./components/Pagination";

// Hook for responsive items per page
function useItemsPerPage() {
  const [itemsPerPage, setItemsPerPage] = useState(16);

  useEffect(() => {
    const handleResize = () => {
      setItemsPerPage(window.innerWidth < 768 ? 8 : 16);
    };

    handleResize(); // Initial check
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return itemsPerPage;
}

export default function OrderPage() {
  const { user, logout, isLoggingOut } = useStaffAuth();

  // State Management - Client-side filtering
  const [filter, setFilter] = useState<"all" | OrderStatus>(OrderStatus.PENDING);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);

  // Date range tetap di query key karena bisa involve data besar
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");

  // Responsive items per page
  const itemsPerPage = useItemsPerPage();

  // Fetch orders - HANYA date range di query key
  const {
    data: ordersData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["orders", dateFrom, dateTo],
    queryFn: () =>
      orderApi.getOrdersWithFilters({
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        limit: 100,
      }),
    refetchOnWindowFocus: false,
    staleTime: 30000,
  });

  // Socket integration untuk real-time updates
  useStaffOrderSocket({ enableToast: true });

  // Extract orders
  const orders = ordersData?.data || [];

  // CLIENT-SIDE FILTERING - 2 Level filtering
  // Level 1: Filter by search only (untuk count tabs)
  const ordersForCount = orders.filter((order) => {
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      const matchesName = order.customerName?.toLowerCase().includes(query);
      const matchesId = order.id.toString().includes(query);

      return matchesName || matchesId;
    }
    return true;
  });

  // Level 2: Filter by search + status (untuk display grid)
  const filteredOrders = ordersForCount.filter((order) => {
    if (filter !== "all" && order.status !== filter) return false;
    return true;
  });

  // Pagination calculation
  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedOrders = filteredOrders.slice(startIndex, endIndex);

  // Helper functions - Count dari ordersForCount (biar semua status keliatan)
  const getStatusCount = (status: OrderStatus) =>
    ordersForCount.filter((o) => o.status === status).length;

  const getAllCount = () => ordersForCount.length;

  const handleClearFilters = () => {
    setSearchQuery("");
    setDateFrom("");
    setDateTo("");
    setCurrentPage(1); // Reset pagination
  };

  const handleRefresh = () => {
    refetch();
  };

  const handleLogout = () => {
    if (confirm("Are you sure you want to logout?")) {
      logout();
    }
  };

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filter, searchQuery, dateFrom, dateTo, itemsPerPage]);

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F9F2ED] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading orders...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-[#F9F2ED] flex items-center justify-center">
        <div className="text-center">
          <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <p className="text-gray-900 font-semibold mb-2">
            Failed to load orders
          </p>
          <p className="text-gray-600 mb-4">{(error as Error).message}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F9F2ED]">
      {/* Header */}
      <OrderHeader
        username={user?.username || "Staff"}
        onRefresh={handleRefresh}
        onLogout={handleLogout}
        isRefreshing={isLoading}
        isLoggingOut={isLoggingOut}
      />

      {/* Filters */}
      <OrderFilters
        filter={filter}
        onFilterChange={setFilter}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        dateFrom={dateFrom}
        onDateFromChange={setDateFrom}
        dateTo={dateTo}
        onDateToChange={setDateTo}
        onClearFilters={handleClearFilters}
        getStatusCount={getStatusCount}
        getAllCount={getAllCount}
      />

      {/* Orders Grid */}
      <OrderGrid orders={paginatedOrders} onOrderClick={setSelectedOrder} />

      {/* Pagination */}
      {totalPages > 1 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
        />
      )}

      {/* Modal Detail */}
      {selectedOrder && (
        <OrderModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
        />
      )}
    </div>
  );
}
