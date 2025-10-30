export interface CreateReservationDTO {
  name: string;
  phone: string;
  email: string;
  dateFrom: Date;
  dateTo?: Date;
  personCount: number;
  notes?: string;
  reservedByIp: string;
}

export interface UpdateReservationDTO {
  name?: string;
  phone?: string;
  email?: string;
  dateFrom?: Date;
  dateTo?: Date;
  personCount?: number;
  notes?: string;
}

export interface ReservationResponseDTO {
  id: number;
  name: string;
  phone: string;
  email: string;
  dateFrom: Date;
  dateTo?: Date;
  personCount: number;
  notes?: string;
  status: string;
  assignedTables?: AssignedTableDTO[];
  order?: OrderSummaryDTO;
  payment?: PaymentSummaryDTO;
  createdAt: Date;
  updatedAt: Date;
}

export interface AssignedTableDTO {
  tableId: number;
  tableLabel: string;
  seats: number;
  extraSeats?: number;
  totalCapacity: number;
}

export interface OrderSummaryDTO {
  id: number;
  totalAmount: number;
  status: string;
  itemCount?: number;
  createdAt: Date;
}

export interface PaymentSummaryDTO {
  id: number;
  amount: number;
  method: string;
  status: string;
  paidAt?: Date;
  createdAt: Date;
}

export interface ReservationSearchFiltersDTO {
  status?: string;
  dateFrom?: Date;
  dateTo?: Date;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  personCount?: number;
  tableId?: number;
}

export interface TableAssignmentDTO {
  tableId: number;
  extraSeats?: number;
}

export interface ReservationPaginationDTO<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface CreateReservationWithOrderDTO {
  reservation: CreateReservationDTO;
  tableAssignments: TableAssignmentDTO[];
  orderItems: Array<{
    menuItemId: number;
    qty: number;
    note?: string;
  }>;
}

export interface UpdateReservationStatusDTO {
  reservationId: number;
  newStatus: string;
  updatedByStaffId?: number;
  reason?: string;
}

export interface ReservationAvailabilityDTO {
  dateFrom: Date;
  dateTo?: Date;
  personCount: number;
  isAvailable: boolean;
  availableTables: Array<{
    tableId: number;
    label: string;
    seats: number;
    status: string;
    canAccommodate: boolean;
    requiresExtraSeats: boolean;
    extraSeatsNeeded: number;
  }>;
  suggestedCombinations: Array<{
    tables: Array<{
      tableId: number;
      label: string;
      seats: number;
      extraSeats?: number;
    }>;
    totalCapacity: number;
    isOptimal: boolean;
  }>;
  conflictingReservations: Array<{
    reservationId: number;
    customerName: string;
    dateFrom: Date;
    dateTo?: Date;
    tableLabels: string[];
  }>;
}

export interface ConfirmReservationArrivalDTO {
  reservationId: number;
  arrivedAt: Date;
  confirmedByStaffId: number;
  actualPersonCount?: number;
  notes?: string;
  tableCondition?: string;
}

export interface ReservationDashboardDTO {
  upcomingReservations: ReservationResponseDTO[];
  todayStats: {
    totalReservations: number;
    confirmedReservations: number;
    pendingReservations: number;
    arrivedReservations: number;
    canceledReservations: number;
    totalGuests: number;
    averagePartySize: number;
  };
  capacityUtilization: {
    totalSeats: number;
    reservedSeats: number;
    availableSeats: number;
    utilizationPercentage: number;
  };
  timeSlotAnalysis: Array<{
    hour: number;
    reservationCount: number;
    utilizationRate: number;
  }>;
}

export interface CancelReservationDTO {
  reservationId: number;
  reason: string;
  canceledByStaffId?: number;
  refundRequired?: boolean;
  notifyCustomer?: boolean;
}

export interface ModifyReservationDTO {
  reservationId: number;
  newDateFrom?: Date;
  newDateTo?: Date;
  newPersonCount?: number;
  newTableAssignments?: TableAssignmentDTO[];
  modifiedByStaffId?: number;
  reason?: string;
}






