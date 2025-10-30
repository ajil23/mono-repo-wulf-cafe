"use client";

import { useState } from "react";
import { Calendar, Download } from "lucide-react";

interface RevenueData {
  date: string;
  revenue: number;
  orders: number;
}

interface RevenueFiltersProps {
  onFilterChange: (dateFrom: string, dateTo: string) => void;
  revenueData?: RevenueData[];
  totalRevenue?: number;
  totalOrders?: number;
  dateFrom?: string;
  dateTo?: string;
}

export function RevenueFilters({ 
  onFilterChange, 
  revenueData = [],
  totalRevenue = 0,
  totalOrders = 0,
  dateFrom: propDateFrom,
  dateTo: propDateTo
}: RevenueFiltersProps) {
  const [dateFrom, setDateFrom] = useState(propDateFrom || "");
  const [dateTo, setDateTo] = useState(propDateTo || "");

  const handleApply = () => {
    if (dateFrom && dateTo) {
      onFilterChange(dateFrom, dateTo);
    }
  };

  const handleQuickFilter = (days: number) => {
    const today = new Date();
    const from = new Date(today);
    from.setDate(today.getDate() - days);

    const fromStr = from.toISOString().split("T")[0];
    const toStr = today.toISOString().split("T")[0];

    setDateFrom(fromStr);
    setDateTo(toStr);
    onFilterChange(fromStr, toStr);
  };

  const exportToCSV = () => {
    // Use the revenue data passed from the parent component
    if (!revenueData || revenueData.length === 0) {
      alert('No revenue data available to export');
      return;
    }

    // Generate CSV content
    const headers = ['Date', 'Revenue (IDR)', 'Order Count'];
    const csvContent = [
      headers.join(','),
      ...revenueData.map(item => [
        `"${item.date}"`,
        `"${new Intl.NumberFormat('id-ID', { 
          style: 'currency', 
          currency: 'IDR' 
        }).format(item.revenue)}"`,
        item.orders
      ].join(','))
    ].join('\n');

    // Add summary row
    const summaryRow = [
      '"SUMMARY"',
      `"${new Intl.NumberFormat('id-ID', { 
        style: 'currency', 
        currency: 'IDR' 
      }).format(totalRevenue)}"`,
      totalOrders
    ].join(',\n');
    
    const finalCsvContent = `${csvContent}\n${summaryRow}`;

    // Create and download the CSV file
    const blob = new Blob([finalCsvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `revenue-report-${dateFrom || 'start'}-to-${dateTo || 'today'}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">Revenue Filters</h3>
        <button 
          onClick={exportToCSV}
          className="flex items-center gap-2 px-3 py-2 text-sm text-[#c17f54] bg-[#c17f54]/10 rounded-lg hover:bg-[#c17f54]/20 transition-colors"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* Quick Filters */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => handleQuickFilter(7)}
          className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
        >
          Last 7 Days
        </button>
        <button
          onClick={() => handleQuickFilter(30)}
          className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
        >
          Last 30 Days
        </button>
        <button
          onClick={() => handleQuickFilter(90)}
          className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
        >
          Last 90 Days
        </button>
      </div>

      {/* Custom Date Range */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            From Date
          </label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            To Date
          </label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#c17f54] focus:border-[#c17f54]"
            />
          </div>
        </div>
      </div>

      <button
        onClick={handleApply}
        disabled={!dateFrom || !dateTo}
        className="w-full px-4 py-2 bg-[#c17f54] text-white rounded-lg hover:bg-[#b57049] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Apply Filter
      </button>
    </div>
  );
}
