import { OrderSource } from "../enums";

// ================================
// KITCHEN ORDER ITEM
// ================================

export interface KitchenOrderItem {
  orderItemId: number;
  menuItemId: number;
  menuItemName: string;
  qty: number;
  status: "PREPARING" | "READY" | "SERVED";
  notes?: string;
  estimatedMinutes?: number;
  actualMinutes?: number;
  startedAt?: string; // ISO string
  completedAt?: string; // ISO string

  ingredients?: KitchenOrderItemIngredient[];
}

export interface KitchenOrderItemIngredient {
  ingredientId: number;
  ingredientName: string;
  qty: number;
  unit: string;
}

// ================================
// KITCHEN TICKET
// ================================

export interface KitchenTicket {
  id: string; // TICKET_${orderId}_${timestamp}
  orderId: number;
  tableLabels?: string[];
  customerName?: string;
  orderItems: KitchenOrderItem[];
  status: "PREPARING" | "READY" | "SERVED";
  source?: OrderSource;
  createdAt: string;
  estimatedReadyAt?: string;
  notes?: string;

  // Computed field for display
  displayTableLabel?: string;
}

// ================================
// KITCHEN DASHBOARD
// ================================

export interface KitchenDashboard {
  preparingTickets: KitchenTicket[];
  readyTickets: KitchenTicket[];
  servedTickets: KitchenTicket[];
  queueCount: number;
  averagePrepTime: number;
}

// ================================
// MARK ITEM READY (Request DTO)
// ================================

export interface MarkOrderItemReady {
  orderId: number;
  orderItemId: number;
  actualMinutes?: number; // Optional, auto-calculated if not provided
  completedByStaffId?: number;
}

// ================================
// KITCHEN FILTERS
// ================================

export interface KitchenFilters {
  status?: "PREPARING" | "READY" | "SERVED";
  tableIds?: number[];
  dateFrom?: string;
  dateTo?: string;
}

// ================================
// KITCHEN STATS
// ================================

export interface KitchenStats {
  preparingCount: number;
  readyCount: number;
  servedCount: number;
  totalActive: number;
  averagePrepTime: number;
  onTimePercentage: number;
}
