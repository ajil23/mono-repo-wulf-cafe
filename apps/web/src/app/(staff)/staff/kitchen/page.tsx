"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Poppins } from "next/font/google";
import { ChefHat } from "lucide-react";
import { useStaffAuth } from "@/lib/hooks/useStaff";
import { useKitchenTickets, useMarkItemReady } from "@/lib/hooks/useKitchen";
import { useKitchenSocket } from "@/lib/hooks/socket/useKitchenSocket";
import { KitchenHeader } from "./components/KitchenHeader";
import { KitchenFilters } from "./components/KitchenFilters";
import { DateRangeFilter } from "./components/DateRangeFilter";
import { OrderCard } from "./components/OrderCard";
import { OrderDetails } from "./components/OrderDetails";
import { PrinterSettings } from "./components/PrinterSettings";
import { ErrorDisplay } from "@/components/error/ErrorDisplay";
import type { KitchenTicket } from "@wulfcafe/shared";

const poppins = Poppins({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

const getTodayString = () => {
  const today = new Date();
  return today.toISOString().split("T")[0];
};

const toISOStartOfDay = (dateString: string): string => {
  return `${dateString}T00:00:00.000Z`;
};

const toISOEndOfDay = (dateString: string): string => {
  return `${dateString}T23:59:59.999Z`;
};

export default function KitchenPage() {
  const router = useRouter();
  const { user, logout, isLoggingOut } = useStaffAuth();

  const [selectedTicket, setSelectedTicket] = useState<KitchenTicket | null>(
    null
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [filter, setFilter] = useState<
    "all" | "PREPARING" | "READY" | "SERVED"
  >("PREPARING");
  const [currentTime, setCurrentTime] = useState(new Date());
  const [dateFrom, setDateFrom] = useState<string>(getTodayString);
  const [dateTo, setDateTo] = useState<string>(getTodayString);
  const [printerSettingsOpen, setPrinterSettingsOpen] = useState(false);

  useEffect(() => {
    const updateDateToToday = () => {
      const today = getTodayString();
      setDateFrom(today);
      setDateTo(today);
    };

    const interval = setInterval(updateDateToToday, 60000);
    return () => clearInterval(interval);
  }, []);

  const dateFilters = useMemo(
    () => ({
      dateFrom: dateFrom ? toISOStartOfDay(dateFrom) : undefined,
      dateTo: dateTo ? toISOEndOfDay(dateTo) : undefined,
    }),
    [dateFrom, dateTo]
  );

  const {
    data: allTicketsData,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useKitchenTickets(dateFilters.dateFrom, dateFilters.dateTo, 1, 200);

  const markItemReadyMutation = useMarkItemReady();

  const smartRefetch = useCallback(() => {
    if (!isLoading) {
      refetch();
    }
  }, [isLoading, refetch]);

  const { lastTicketId, isPrinterEnabled } = useKitchenSocket({
    enableSound: true,
    enableVisualAlert: true,
    onTicketCreated: () => {
      refetch();
    },
    onItemReady: () => {
      refetch();
    },
    onOrderReady: () => {
      refetch();
    },
    onAutoServed: () => {
      refetch();
    },
  });

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const allTickets = useMemo(() => {
    return allTicketsData?.data || [];
  }, [allTicketsData]);

  const counts = useMemo(() => {
    return {
      all: allTickets.length,
      preparing: allTickets.filter((t) => t.status === "PREPARING").length,
      ready: allTickets.filter((t) => t.status === "READY").length,
      served: allTickets.filter((t) => t.status === "SERVED").length,
    };
  }, [allTickets]);

  const displayTickets = useMemo(() => {
    if (filter === "all") return allTickets;
    return allTickets.filter((t) => t.status === filter);
  }, [allTickets, filter]);

  useEffect(() => {
    if (displayTickets.length > 0 && !selectedTicket) {
      setSelectedTicket(displayTickets[0]);
    }
  }, [displayTickets, selectedTicket]);

  useEffect(() => {
    if (selectedTicket) {
      if (displayTickets.length > 0) {
        const updatedTicket = displayTickets.find(
          (t) =>
            t.id === selectedTicket.id || t.orderId === selectedTicket.orderId
        );

        if (updatedTicket) {
          const currentStr = JSON.stringify(selectedTicket);
          const updatedStr = JSON.stringify(updatedTicket);

          if (currentStr !== updatedStr) {
            setSelectedTicket(updatedTicket);
          }
        } else {
          setSelectedTicket(displayTickets[0]);
        }
      } else {
        setSelectedTicket(null);
      }
    }
  }, [displayTickets, selectedTicket]);

  const handleDateFilterChange = useCallback(
    (newDateFrom?: string, newDateTo?: string) => {
      if (newDateFrom) setDateFrom(newDateFrom);
      if (newDateTo) setDateTo(newDateTo);
    },
    []
  );

  const handleMarkItemReady = async (orderItemId: number) => {
    if (!selectedTicket) return;

    try {
      await markItemReadyMutation.mutateAsync({
        orderId: selectedTicket.orderId,
        orderItemId,
      });
    } catch (error) {
      console.error("Failed to mark item ready:", error);
    }
  };

  const handleLogout = () => {
    if (confirm("Are you sure you want to logout?")) {
      logout();
    }
  };

  if (isLoading && !allTicketsData) {
    return (
      <div
        className={`min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-50 to-orange-50 ${poppins.className}`}
      >
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-[#c17f54] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-[#5A5A5A]">Loading kitchen...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={poppins.className}>
        <ErrorDisplay error={error} variant="fullpage" onRetry={refetch} />
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 ${poppins.className}`}
    >
      <div className="lg:hidden">
        <KitchenHeader
          username={user?.username}
          preparingCount={counts.preparing}
          readyCount={counts.ready}
          servedCount={counts.served}
          onRefresh={smartRefetch}
          onLogout={handleLogout}
          onBack={() => router.push("/staff/dashboard")}
          isRefreshing={isFetching}
          isLoggingOut={isLoggingOut}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          isMobile={true}
          onOpenPrinterSettings={() => setPrinterSettingsOpen(true)}
          isPrinterEnabled={isPrinterEnabled}
        />
      </div>

      <div className="flex h-screen lg:h-auto lg:min-h-screen">
        {/* Sidebar */}
        <div
          className={`fixed lg:relative inset-y-0 left-0 z-50 w-80 bg-white border-r border-[#E3E3E3] transform transition-transform duration-300 ease-in-out ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          }`}
        >
          {/* Desktop Header */}
          <div className="hidden lg:block">
            <KitchenHeader
              username={user?.username}
              preparingCount={counts.preparing}
              readyCount={counts.ready}
              servedCount={counts.served}
              onRefresh={smartRefetch}
              onLogout={handleLogout}
              onBack={() => router.push("/staff/dashboard")}
              isRefreshing={isFetching}
              isLoggingOut={isLoggingOut}
              sidebarOpen={sidebarOpen}
              onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
              isMobile={false}
              onOpenPrinterSettings={() => setPrinterSettingsOpen(true)}
              isPrinterEnabled={isPrinterEnabled}
            />
          </div>

          {/* Date Filter */}
          <div className="p-3 border-b border-[#E3E3E3] bg-gray-50">
            <DateRangeFilter
              onFilterChange={handleDateFilterChange}
              defaultToToday={true}
            />
          </div>

          {/* Filter Tabs */}
          <KitchenFilters
            selectedFilter={filter}
            onFilterChange={setFilter}
            counts={counts}
          />

          {/* Orders List */}
          <div className="relative">
            {isFetching && allTicketsData && (
              <div className="absolute top-0 left-0 right-0 z-10 bg-blue-50 border-b border-blue-200 px-3 py-2">
                <div className="flex items-center gap-2 text-xs text-blue-700">
                  <div className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                  <span>Memperbarui...</span>
                </div>
              </div>
            )}

            <div
              className={`overflow-y-auto h-[calc(100vh-300px)] lg:h-[calc(100vh-280px)] ${
                isFetching && allTicketsData ? "pt-10" : ""
              }`}
            >
              {displayTickets.map((ticket) => (
                <OrderCard
                  key={ticket.id}
                  ticket={ticket}
                  isSelected={selectedTicket?.id === ticket.id}
                  onClick={() => {
                    setSelectedTicket(ticket);
                    setSidebarOpen(false);
                  }}
                  currentTime={currentTime}
                  className={
                    ticket.orderId === lastTicketId ? "animate-pulse-once" : ""
                  }
                />
              ))}

              {/* Empty State */}
              {displayTickets.length === 0 && !isFetching && (
                <div className="p-8 text-center text-gray-500">
                  <ChefHat className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                  <p className="text-sm">Tidak ada ticket untuk filter ini</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-auto">
          {selectedTicket ? (
            <OrderDetails
              ticket={selectedTicket}
              currentTime={currentTime}
              onMarkItemReady={handleMarkItemReady}
              isMarkingReady={markItemReadyMutation.isPending}
            />
          ) : (
            <div className="flex items-center justify-center min-h-[calc(100vh-64px)] lg:min-h-screen">
              <div className="text-center text-[#5A5A5A]">
                <ChefHat className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                <p className="text-lg">Pilih pesanan untuk melihat detail</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.3)" }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Printer Settings Modal */}
      <PrinterSettings
        isOpen={printerSettingsOpen}
        onClose={() => setPrinterSettingsOpen(false)}
      />
    </div>
  );
}
