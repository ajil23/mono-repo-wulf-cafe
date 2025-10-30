export interface CreateKitchenTicketDTO {
  orderId: number;
  tableIds?: number[];
  reservationId?: number | null;
  tableLabels?: string[];
  customerName?: string;
  notes?: string;
  orderItems: KitchenOrderItemInputDTO[];
}

export interface KitchenOrderItemInputDTO {
  orderItemId: number;
  menuItemId: number;
  menuItemName: string;
  qty: number;
  notes?: string;
  estimatedMinutes?: number;
  ingredients?: KitchenOrderItemIngredientDTO[];
}

export interface KitchenTicketDTO {
  id: string;
  orderId: number;
  tableLabels?: string[];
  customerName?: string;
  orderItems: KitchenOrderItemDTO[];
  status: "PREPARING" | "READY" | "SERVED";
  createdAt: Date;
  estimatedReadyAt?: Date;
  notes?: string;

  displayTableLabel?: string;
}

export interface KitchenOrderItemDTO {
  orderItemId: number;
  menuItemName: string;
  qty: number;
  status: "PREPARING" | "READY" | "SERVED";
  notes?: string;
  estimatedMinutes?: number;
  actualMinutes?: number;
  startedAt?: Date;
  completedAt?: Date;
  ingredients: KitchenOrderItemIngredientDTO[];
}

export interface KitchenOrderItemIngredientDTO {
  ingredientId: number;
  ingredientName: string;
  qty: number;
  unit: string;
}

export interface MarkOrderItemReadyDTO {
  orderId: number;
  orderItemId: number;
  actualMinutes?: number;
  completedByStaffId?: number;
}

export interface KitchenDashboardDTO {
  preparingTickets: KitchenTicketDTO[];
  readyTickets: KitchenTicketDTO[];
  servedTickets: KitchenTicketDTO[];
  queueCount: number;
  averagePrepTime: number;
}

export interface PrepTimeDTO {
  id: number;
  orderItemId: number;
  estimatedMinutes?: number;
  actualMinutes?: number;
  startedAt?: Date;
  completedAt?: Date;
}

export interface KitchenStatsDTO {
  averageTime: number;
  totalCompleted: number;
  onTimePercentage: number;
}

export interface KitchenTicketSearchFiltersDTO {
  status?: "PREPARING" | "READY" | "SERVED";
  tableIds?: number[];
  dateFrom?: Date;
  dateTo?: Date;
}

export interface KitchenTicketPaginationDTO<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
