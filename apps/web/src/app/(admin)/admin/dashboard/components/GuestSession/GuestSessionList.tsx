"use client";

import { Clock, Users, DollarSign, AlertCircle } from "lucide-react";

// PLACEHOLDER: Backend doesn't have direct guest session endpoint yet
// Guest sessions are accessed via table.recentOrders or order.guestSessionId

interface GuestSessionListProps {
  sessions?: any[]; // Placeholder - will be properly typed when backend ready
}

export function GuestSessionList({ sessions = [] }: GuestSessionListProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const formatDateTime = (dateTime: string) => {
    return new Date(dateTime).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="space-y-4">
      {/* Info Banner */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-yellow-800">
            Guest Session Tracking - Coming Soon
          </p>
          <p className="text-xs text-yellow-700 mt-1">
            Direct guest session endpoint is not yet implemented. Currently,
            guest sessions can be viewed through table details or order
            tracking.
          </p>
        </div>
      </div>

      {/* Placeholder Content */}
      {sessions.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-lg border border-gray-200">
          <Clock className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-600 font-medium">No Active Guest Sessions</p>
          <p className="text-sm text-gray-500 mt-1">
            Guest sessions will appear here once the backend endpoint is ready
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((session: any) => (
            <div
              key={session.id}
              className="bg-gradient-to-r from-gray-50 to-white rounded-lg p-5 border border-gray-200 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div
                    className={`w-3 h-3 rounded-full ${
                      session.status === "active"
                        ? "bg-green-500 animate-pulse"
                        : "bg-gray-400"
                    }`}
                  />
                  <div>
                    <h4 className="font-bold text-gray-900 text-lg">
                      {session.customerName || "Guest"}
                    </h4>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-sm text-gray-600 flex items-center gap-1">
                        <Users className="w-4 h-4" />
                        {session.tableNumber}
                      </span>
                      <span className="text-sm text-gray-600 flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        {session.duration}
                      </span>
                      <span className="text-sm text-gray-600">
                        {session.orderCount} orders
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-xl text-gray-900 flex items-center gap-1">
                    <DollarSign className="w-5 h-5" />
                    {formatCurrency(session.totalSpent)}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {formatDateTime(session.startTime)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
