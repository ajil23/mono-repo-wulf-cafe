"use client";

import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  CreditCard,
  Activity,
} from "lucide-react";

interface RevenueChartProps {
  revenueData: {
    date: string;
    revenue: number;
    orders: number;
    cash: number;
    qris: number;
    creditCard: number;
  }[];
  totalRevenue: number;
  totalOrders: number;
  avgOrderValue: number;
  growthRate?: number; // ✅ NEW: Dynamic growth rate
}

export function RevenueChart({
  revenueData,
  totalRevenue,
  totalOrders,
  avgOrderValue,
  growthRate,
}: RevenueChartProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
    });
  };

  const maxRevenue = Math.max(...revenueData.map((d) => d.revenue));

  // ✅ Format growth rate for display
  const formatGrowthRate = (rate: number | undefined) => {
    if (rate === undefined || rate === null) return "N/A";
    const sign = rate >= 0 ? "+" : "";
    return `${sign}${rate.toFixed(1)}%`;
  };

  // ✅ Determine growth color
  const getGrowthColor = (rate: number | undefined) => {
    if (rate === undefined || rate === null) return "text-gray-900";
    return rate >= 0 ? "text-green-600" : "text-red-600";
  };

  // ✅ Determine growth icon
  const GrowthIcon =
    growthRate === undefined || growthRate === null
      ? Activity
      : growthRate >= 0
      ? TrendingUp
      : TrendingDown;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-green-50 to-green-100 border border-green-200 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-green-800">
                Total Revenue
              </p>
              <p className="text-2xl font-bold text-green-900 mt-1">
                {formatCurrency(totalRevenue)}
              </p>
            </div>
            <DollarSign className="w-8 h-8 text-green-600" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-blue-800">Total Orders</p>
              <p className="text-2xl font-bold text-blue-900 mt-1">
                {totalOrders}
              </p>
            </div>
            <CreditCard className="w-8 h-8 text-blue-600" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-purple-50 to-purple-100 border border-purple-200 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-purple-800">
                Avg. Order Value
              </p>
              <p className="text-2xl font-bold text-purple-900 mt-1">
                {formatCurrency(avgOrderValue)}
              </p>
            </div>
            <TrendingUp className="w-8 h-8 text-purple-600" />
          </div>
        </div>

        {/* ✅ UPDATED: Dynamic Growth Rate Card */}
        <div className="bg-gradient-to-br from-orange-50 to-orange-100 border border-orange-200 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-orange-800">Growth Rate</p>
              <p
                className={`text-2xl font-bold mt-1 ${getGrowthColor(
                  growthRate
                )}`}
              >
                {formatGrowthRate(growthRate)}
              </p>
              {growthRate !== undefined && growthRate !== null && (
                <p className="text-xs text-orange-600 mt-1">
                  vs previous period
                </p>
              )}
            </div>
            <GrowthIcon className="w-8 h-8 text-orange-600" />
          </div>
        </div>
      </div>

      {/* Bar Chart */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Daily Revenue
        </h3>
        <div className="space-y-3">
          {revenueData.map((day) => (
            <div key={day.date} className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-gray-700">
                  {formatDate(day.date)}
                </span>
                <span className="font-bold text-gray-900">
                  {formatCurrency(day.revenue)}
                </span>
              </div>
              <div className="relative h-8 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#c17f54] to-[#d89a6f] rounded-full transition-all"
                  style={{ width: `${(day.revenue / maxRevenue) * 100}%` }}
                />
                <span className="absolute inset-0 flex items-center px-3 text-xs font-medium text-gray-700">
                  {day.orders} orders
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Payment Methods Breakdown */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Payment Methods
        </h3>
        <div className="space-y-4">
          {revenueData.length > 0 && (
            <>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-green-500 rounded-full" />
                  <span className="text-sm text-gray-700">Cash</span>
                </div>
                <span className="font-semibold text-gray-900">
                  {formatCurrency(
                    revenueData.reduce((sum, d) => sum + (d.cash || 0), 0)
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-purple-500 rounded-full" />
                  <span className="text-sm text-gray-700">Gateway</span>
                </div>
                <span className="font-semibold text-gray-900">
                  {formatCurrency(
                    revenueData.reduce((sum, d) => sum + (d.creditCard || 0), 0)
                  )}
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
