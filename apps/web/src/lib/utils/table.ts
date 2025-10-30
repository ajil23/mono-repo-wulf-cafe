import { TableStatus } from "@wulfcafe/shared";
import type { CafeTable } from "@wulfcafe/shared";

/**
 * Get table status badge color
 */
export function getTableStatusColor(status?: TableStatus) {
  switch (status) {
    case TableStatus.AVAILABLE:
      return {
        bg: "bg-green-100",
        text: "text-green-700",
        border: "border-green-300",
        dot: "bg-green-500",
        label: "Available",
      };
    case TableStatus.OCCUPIED:
      return {
        bg: "bg-red-100",
        text: "text-red-700",
        border: "border-red-300",
        dot: "bg-red-500",
        label: "Occupied",
      };
    case TableStatus.RESERVED:
      return {
        bg: "bg-yellow-100",
        text: "text-yellow-700",
        border: "border-yellow-300",
        dot: "bg-yellow-500",
        label: "Reserved",
      };
    case TableStatus.MAINTENANCE:
      return {
        bg: "bg-gray-100",
        text: "text-gray-700",
        border: "border-gray-300",
        dot: "bg-gray-500",
        label: "Maintenance",
      };
    default:
      return {
        bg: "bg-green-100",
        text: "text-green-700",
        border: "border-green-300",
        dot: "bg-green-500",
        label: "Available",
      };
  }
}

/**
 * Check if table is reservation table (has reservation relation)
 */
export function isReservationTable(table: CafeTable): boolean {
  if (!table.reservation || table.reservation.length === 0) {
    return false;
  }

  const hasActiveReservation = table.reservation.some(
    (res) =>
      res.reservation?.status !== "COMPLETED" &&
      res.reservation?.status !== "CANCELED"
  );

  return hasActiveReservation;
}

/**
 * Check if table can be cleaned up
 */
export function canCleanupTable(table: CafeTable): boolean {
  // Can't cleanup if AVAILABLE or RESERVED
  if (
    table.status === TableStatus.AVAILABLE ||
    table.status === TableStatus.RESERVED
  ) {
    return false;
  }

  // Check if has served orders (computed from recentOrders)
  const hasServedOrders = table.recentOrders?.some(
    (order) => order.status === "SERVED"
  );

  if (!hasServedOrders) {
    return false;
  }

  // Can cleanup if OCCUPIED or MAINTENANCE AND has served orders
  return (
    table.status === TableStatus.OCCUPIED ||
    table.status === TableStatus.MAINTENANCE
  );
}

/**
 * Get occupied duration in minutes
 */
export function getOccupiedDuration(table: CafeTable): number | null {
  if (table.status !== TableStatus.OCCUPIED) return null;
  if (!table.updatedAt) return null;

  const updatedAt = new Date(table.updatedAt);
  const now = new Date();
  const diffMs = now.getTime() - updatedAt.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  return diffMins;
}

/**
 * Format duration untuk display
 */
export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes}m`;
  }

  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

/**
 * Group tables by reservation
 */
export function groupTablesByReservation(
  tables: CafeTable[]
): Map<number, CafeTable[]> {
  const grouped = new Map<number, CafeTable[]>();

  tables.forEach((table) => {
    if (table.reservation && table.reservation.length > 0) {
      // Only group ACTIVE reservations
      const activeReservation = table.reservation.find(
        (res) =>
          res.reservation?.status !== "COMPLETED" &&
          res.reservation?.status !== "CANCELED"
      );

      if (activeReservation) {
        const reservationId = activeReservation.reservationId;

        if (!grouped.has(reservationId)) {
          grouped.set(reservationId, []);
        }

        grouped.get(reservationId)!.push(table);
      }
    }
  });

  return grouped;
}
