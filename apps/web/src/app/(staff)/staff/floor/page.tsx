"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { LogOut, RefreshCw, Users, ArrowLeft } from "lucide-react";
import { useStaffAuth } from "@/lib/hooks/useStaff";
import { useFloorTables, useCleanupTables } from "@/lib/hooks/useTables";
import { useFloorSocket } from "@/lib/hooks/socket/useFloorSocket";
import { TableGrid } from "./components/TableGrid";
import { TableFilters } from "./components/TableFilters";
import { CleanupConfirmModal } from "./components/CleanupConfirmModal";
import { TableDetailsSheet } from "./components/TableDetailsSheet";
import { ErrorDisplay } from "@/components/error/ErrorDisplay";
import Pagination from "./components/Pagination";
import type { CafeTable, TableStatus } from "@wulfcafe/shared";

// Hook for responsive items per page
function useItemsPerPage() {
  const [itemsPerPage, setItemsPerPage] = useState(15);

  useEffect(() => {
    const handleResize = () => {
      setItemsPerPage(window.innerWidth < 768 ? 9 : 15);
    };

    handleResize(); // Initial check
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return itemsPerPage;
}

export default function FloorMonitorPage() {
  const router = useRouter();
  const { user, logout, isLoggingOut } = useStaffAuth();

  // Filter state - client-side only
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Modal states
  const [cleanupModalOpen, setCleanupModalOpen] = useState(false);
  const [selectedTable, setSelectedTable] = useState<CafeTable | null>(null);
  const [detailsSheetOpen, setDetailsSheetOpen] = useState(false);

  // Responsive items per page
  const itemsPerPage = useItemsPerPage();

  // Fetch ALL tables (no filter in query)
  const {
    data: tablesData,
    isLoading,
    error,
    refetch,
  } = useFloorTables({
    limit: 100,
  });

  // Cleanup mutations
  const cleanupTablesMutation = useCleanupTables();

  // Socket for real-time updates
  useFloorSocket({
    onTableStatusChanged: () => {
      console.log("Table status changed via socket");
    },
    onTableCleanupCompleted: () => {
      setCleanupModalOpen(false);
      setSelectedTable(null);
    },
    onBatchCleanupCompleted: () => {
      setCleanupModalOpen(false);
      setSelectedTable(null);
    },
  });

  // Get all tables
  const allTables = tablesData?.data || [];

  // CLIENT-SIDE FILTERING
  const filteredTables = useMemo(() => {
    if (!selectedStatus) return allTables;
    return allTables.filter((table) => table.status === selectedStatus);
  }, [allTables, selectedStatus]);

  // PAGINATION
  const totalPages = Math.ceil(filteredTables.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedTables = filteredTables.slice(startIndex, endIndex);

  // Calculate table counts from ALL tables (not filtered)
  const tableCounts = useMemo(() => {
    return {
      all: allTables.length,
      available: allTables.filter((t) => t.status === "AVAILABLE").length,
      occupied: allTables.filter((t) => t.status === "OCCUPIED").length,
      reserved: allTables.filter((t) => t.status === "RESERVED").length,
      maintenance: allTables.filter((t) => t.status === "MAINTENANCE").length,
    };
  }, [allTables]);

  // Reset to page 1 when filter or itemsPerPage changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedStatus, itemsPerPage]);

  // Handlers
  const handleCleanup = (table: CafeTable) => {
    setSelectedTable(table);
    setCleanupModalOpen(true);
  };

  const handleConfirmCleanup = (tableIds: number[]) => {
    cleanupTablesMutation.mutate(tableIds);
  };

  const handleViewDetails = (table: CafeTable) => {
    setSelectedTable(table);
    setDetailsSheetOpen(true);
  };

  const handleRefresh = () => {
    refetch();
  };

  const handleLogout = () => {
    if (confirm("Are you sure you want to logout?")) {
      logout();
    }
  };

  const handleBack = () => {
    router.push("/staff/dashboard");
  };

  // Loading state
  if (isLoading && !tablesData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-12 h-12 animate-spin text-amber-700 mx-auto mb-4" />
          <p className="text-zinc-600">Loading floor data...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <ErrorDisplay
        error={error}
        variant="fullpage"
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50">
      {/* Header - Sticky */}
      <header className="sticky top-0 z-30 bg-white border-b border-zinc-200 shadow-sm">
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
          {/* Top Row - Logo, Title, Actions */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <button
                onClick={handleBack}
                className="p-2 hover:bg-zinc-100 rounded-lg transition-colors text-zinc-600 hover:text-zinc-900"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              <Image
                src="/logo/wulflogo.png"
                alt="Wulf Logo"
                width={48}
                height={48}
                className="w-10 h-10 sm:w-12 sm:h-12 object-contain"
                priority
              />
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900">
                  Floor Monitor
                </h1>
                <p className="text-sm text-zinc-600">
                  Welcome,{" "}
                  <span className="font-semibold">{user?.username}</span>
                </p>
              </div>
            </div>

            {/* Desktop Actions */}
            <div className="hidden sm:flex items-center gap-3">
              <button
                onClick={handleRefresh}
                disabled={isLoading}
                className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-800 transition-colors disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`}
                />
                Refresh
              </button>

              <button
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="flex items-center gap-2 text-sm text-red-600 hover:text-red-800 transition-colors disabled:opacity-50 ml-auto"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>

            {/* Mobile Actions */}
            <div className="flex sm:hidden items-center gap-2">
              <button
                onClick={handleRefresh}
                disabled={isLoading}
                className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-5 h-5 ${isLoading ? "animate-spin" : ""}`}
                />
              </button>

              <button
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="p-2 rounded-lg hover:bg-red-50 disabled:opacity-50"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Stats Row */}
          <div className="flex items-center gap-4 mb-4 overflow-x-auto pb-2 no-scrollbar">
            <div className="flex items-center gap-2 px-4 py-2 bg-zinc-100 rounded-lg whitespace-nowrap">
              <Users className="w-4 h-4 text-zinc-600" />
              <span className="text-sm font-semibold text-zinc-700">
                Total: {tableCounts.all}
              </span>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 bg-green-100 rounded-lg whitespace-nowrap">
              <span className="text-sm font-semibold text-green-700">
                Available: {tableCounts.available}
              </span>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 bg-red-100 rounded-lg whitespace-nowrap">
              <span className="text-sm font-semibold text-red-700">
                Occupied: {tableCounts.occupied}
              </span>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 bg-yellow-100 rounded-lg whitespace-nowrap">
              <span className="text-sm font-semibold text-yellow-700">
                Reserved: {tableCounts.reserved}
              </span>
            </div>
          </div>

          {/* Filters */}
          <TableFilters
            selectedStatus={selectedStatus}
            onStatusChange={setSelectedStatus}
            tableCounts={tableCounts}
          />
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <TableGrid
          tables={paginatedTables}
          isLoading={isLoading}
          onCleanup={handleCleanup}
          onViewDetails={handleViewDetails}
        />

        {/* Pagination */}
        {totalPages > 1 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        )}
      </main>

      {/* Modals */}
      <CleanupConfirmModal
        isOpen={cleanupModalOpen}
        table={selectedTable}
        allTables={allTables}
        onConfirm={handleConfirmCleanup}
        onCancel={() => {
          setCleanupModalOpen(false);
          setSelectedTable(null);
        }}
        isLoading={cleanupTablesMutation.isPending}
      />

      <TableDetailsSheet
        isOpen={detailsSheetOpen}
        table={selectedTable}
        onClose={() => {
          setDetailsSheetOpen(false);
          setSelectedTable(null);
        }}
        onCleanup={handleCleanup}
      />
    </div>
  );
}
