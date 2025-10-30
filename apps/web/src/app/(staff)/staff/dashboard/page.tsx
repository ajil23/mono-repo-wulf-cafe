"use client";

import {
  Utensils,
  ChefHat,
  Grid3x3,
  Clock,
  ArrowRight,
  Calendar,
  CheckCircle,
  Loader2,
  Users,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Package,
  Banknote,
  LogOut,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStaffAuth } from "@/lib/hooks/useStaff";
import { useStaffStore } from "@/lib/stores/staff.store";
import { useStaffDashboard } from "@/lib/hooks/useStaffDashboard";
import { useStaffDashboardStore } from "@/lib/stores/staffDashboard.store";
import { useStaffDashboardSocket } from "@/lib/hooks/socket/useStaffDashboardSocket";
import { ErrorDisplay } from "@/components/error/ErrorDisplay";
import { LiveClock } from "@/components/common/LiveClock";

export default function StaffDashboard() {
  const router = useRouter();
  const { user } = useStaffStore();
  const { logout, isLoggingOut } = useStaffAuth();
  const { stats, isLoading, error } = useStaffDashboard();
  const activities = useStaffDashboardStore((s) => s.activities);
  const { isConnected } = useStaffDashboardSocket();

  const handleLogout = async () => {
    if (confirm("Are you sure you want to logout?")) {
      try {
        await logout();
      } catch (error) {
        console.error("Logout error:", error);
      }
    }
  };

  const handleNavigateToAdmin = () => {
    router.push("/admin/dashboard");
  };

  const showAdminLink = user?.role?.name === "ADMIN";

  const quickActions = [
    {
      title: "Order Monitor",
      description: "Kelola pesanan dan status meja",
      icon: Utensils,
      href: "/staff/orders",
      color: "bg-blue-500 hover:bg-blue-600",
      iconColor: "text-blue-500",
    },
    {
      title: "Kitchen Dashboard",
      description: "Monitor pesanan dapur",
      icon: ChefHat,
      href: "/staff/kitchen",
      color: "bg-green-500 hover:bg-green-600",
      iconColor: "text-green-500",
    },
    {
      title: "Floor Monitor",
      description: "Pantau status lantai restoran",
      icon: Grid3x3,
      href: "/staff/floor",
      color: "bg-purple-500 hover:bg-purple-600",
      iconColor: "text-purple-500",
    },
    {
      title: "Cashier",
      description: "Proses pembayaran customer",
      icon: Banknote,
      href: "/staff/cashier",
      color: "bg-orange-500 hover:bg-orange-600",
      iconColor: "text-orange-500",
    },
  ];

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-orange-600 mx-auto mb-4" />
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return <ErrorDisplay error={error} variant="fullpage" />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image
              src="/logo/wulflogo.png"
              alt="Wolf Logo"
              width={40}
              height={40}
              className="object-contain w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12"
              priority
            />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Staff Dashboard
              </h1>
              <p className="text-sm text-gray-600">
                Welcome back,{" "}
                <span className="font-semibold text-orange-600">
                  {user?.username || "Guest"}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-sm text-gray-500">
              <LiveClock />
            </div>
            {showAdminLink && (
              <button
                onClick={handleNavigateToAdmin}
                className="flex items-center gap-2 px-3 py-2 bg-[#c17f54] hover:bg-[#b57049] text-white rounded-lg transition-colors"
              >
                <Users className="w-4 h-4" />
                <span className="text-sm">Admin Dashboard</span>
              </button>
            )}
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

      <div className="container mx-auto px-6 py-8">
        {/* Top Stats Cards - 3 Card Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Table Status Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">Table Status</h3>
              <Users className="w-5 h-5 text-blue-500" />
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Total Tables</span>
                <span className="font-bold text-gray-900">
                  {stats.totalTables}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Available</span>
                <span className="font-bold text-green-600">
                  {stats.availableTables}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Occupied</span>
                <span className="font-bold text-red-600">
                  {stats.occupiedTables}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Reserved</span>
                <span className="font-bold text-yellow-600">
                  {stats.reservedTables}
                </span>
              </div>
              <div className="pt-2 border-t border-gray-200">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-700">
                    Occupancy Rate
                  </span>
                  <span className="font-bold text-blue-600">
                    {stats.totalTables > 0
                      ? Math.round(
                          ((stats.occupiedTables + stats.reservedTables) /
                            stats.totalTables) *
                            100
                        )
                      : 0}
                    %
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Revenue Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">Today's Revenue</h3>
              <DollarSign className="w-5 h-5 text-green-500" />
            </div>
            <div className="text-3xl font-bold text-gray-900 mb-2">
              {formatCurrency(stats.todayRevenue)}
            </div>
            <div className="flex items-center gap-2 text-sm">
              {stats.revenueGrowth >= 0 ? (
                <>
                  <TrendingUp className="w-4 h-4 text-green-500" />
                  <span className="text-green-600 font-medium">
                    +{stats.revenueGrowth.toFixed(1)}% from yesterday
                  </span>
                </>
              ) : (
                <>
                  <TrendingDown className="w-4 h-4 text-red-500" />
                  <span className="text-red-600 font-medium">
                    {stats.revenueGrowth.toFixed(1)}% from yesterday
                  </span>
                </>
              )}
            </div>
            <div className="mt-4 text-xs text-gray-500">
              Last updated: {new Date().toLocaleTimeString("id-ID")}
            </div>
          </div>

          {/* Active Orders Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900">Active Orders</h3>
              <Package className="w-5 h-5 text-orange-500" />
            </div>
            <div className="text-3xl font-bold text-gray-900 mb-2">
              {stats.activeOrders}
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Preparing</span>
                <span className="font-medium text-orange-600">
                  {stats.preparingTickets}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Ready to Serve</span>
                <span className="font-medium text-green-600">
                  {stats.readyTickets}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">In Progress</span>
                <span className="font-medium text-blue-600">
                  {stats.activeOrders -
                    stats.preparingTickets -
                    stats.readyTickets}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions Grid */}
        <div className="mb-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Quick Access
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {quickActions.map((action, index) => {
              const IconComponent = action.icon;
              return (
                <Link
                  key={index}
                  href={action.href}
                  className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-all hover:scale-105 group"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div
                      className={`p-3 rounded-lg ${action.iconColor} bg-opacity-10`}
                    >
                      <IconComponent className="w-6 h-6" />
                    </div>
                    <ArrowRight className="w-5 h-5 text-gray-400 group-hover:text-gray-600 transition-colors" />
                  </div>
                  <h4 className="font-bold text-gray-900 text-lg mb-2">
                    {action.title}
                  </h4>
                  <p className="text-gray-600 text-sm">{action.description}</p>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Recent Activity */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-gray-900">
                Recent Activity
              </h3>
              <Clock className="w-5 h-5 text-gray-400" />
            </div>
            <div className="space-y-4">
              {activities.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p className="text-sm">No recent activities</p>
                  <p className="text-xs mt-1">
                    Activities will appear here in real-time
                  </p>
                </div>
              ) : (
                activities.slice(0, 10).map((activity) => (
                  <div
                    key={activity.id}
                    className="flex items-center gap-4 p-3 hover:bg-gray-50 rounded-lg transition-colors"
                  >
                    <div
                      className={`p-2 rounded-full ${getActivityColor(
                        activity.type
                      )}`}
                    >
                      {getActivityIcon(activity.type)}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-gray-900 text-sm">
                        {activity.action}
                      </p>
                      <p className="text-gray-500 text-xs">
                        {activity.table} • {activity.time}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* System Status */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-gray-900">
                System Status
              </h3>
              <div
                className={`w-3 h-3 rounded-full ${
                  isConnected ? "bg-green-500 animate-pulse" : "bg-red-500"
                }`}
              ></div>
            </div>
            <div className="space-y-4">
              <SystemStatusItem
                label="Order System"
                status={isConnected ? "Online" : "Offline"}
                isOnline={isConnected}
              />
              <SystemStatusItem
                label="Kitchen Display"
                status={isConnected ? "Online" : "Offline"}
                isOnline={isConnected}
              />
              <SystemStatusItem
                label="Payment System"
                status={isConnected ? "Online" : "Offline"}
                isOnline={isConnected}
              />
              <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <span className="font-medium text-blue-800">
                    Active Session
                  </span>
                </div>
                <span className="text-blue-600 text-sm font-medium">
                  {user?.role?.name || "Staff"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper Components
function SystemStatusItem({
  label,
  status,
  isOnline,
}: {
  label: string;
  status: string;
  isOnline: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between p-3 rounded-lg ${
        isOnline ? "bg-green-50" : "bg-red-50"
      }`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`w-2 h-2 rounded-full ${
            isOnline ? "bg-green-500" : "bg-red-500"
          }`}
        ></div>
        <span
          className={`font-medium ${
            isOnline ? "text-green-800" : "text-red-800"
          }`}
        >
          {label}
        </span>
      </div>
      <span
        className={`text-sm font-medium ${
          isOnline ? "text-green-600" : "text-red-600"
        }`}
      >
        {status}
      </span>
    </div>
  );
}

// Helper functions
function getActivityIcon(type: string) {
  switch (type) {
    case "order":
      return <Utensils className="w-4 h-4" />;
    case "ready":
      return <ChefHat className="w-4 h-4" />;
    case "reservation":
      return <Calendar className="w-4 h-4" />;
    case "completed":
      return <CheckCircle className="w-4 h-4" />;
    case "cleanup":
      return <Grid3x3 className="w-4 h-4" />;
    default:
      return <Clock className="w-4 h-4" />;
  }
}

function getActivityColor(type: string) {
  switch (type) {
    case "order":
      return "bg-blue-100 text-blue-600";
    case "ready":
      return "bg-green-100 text-green-600";
    case "reservation":
      return "bg-purple-100 text-purple-600";
    case "completed":
      return "bg-gray-100 text-gray-600";
    case "cleanup":
      return "bg-orange-100 text-orange-600";
    default:
      return "bg-gray-100 text-gray-600";
  }
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}
