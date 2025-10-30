import {
  ReservationResponseDTO,
  AssignedTableDTO,
  OrderSummaryDTO,
  PaymentSummaryDTO,
  ReservationPaginationDTO,
  ReservationAvailabilityDTO,
  ReservationDashboardDTO,
} from "../dtos/ReservationDTOs";

export class ReservationMapper {
  /**
   * Convert Reservation entity to response DTO
   */
  static toReservationResponseDTO(reservation: any): ReservationResponseDTO {
    return {
      id: reservation.id,
      name: reservation.name,
      phone: reservation.phone || undefined,
      email: reservation.email || undefined,
      dateFrom: reservation.dateFrom,
      dateTo: reservation.dateTo || undefined,
      personCount: reservation.personCount,
      notes: reservation.notes || undefined,
      status: reservation.status,
      assignedTables: reservation.reservationTables
        ? this.toAssignedTableDTOs(reservation.reservationTables)
        : undefined,
      order: reservation.order
        ? this.toOrderSummaryDTO(reservation.order)
        : undefined,
      payment: reservation.payment
        ? this.toPaymentSummaryDTO(reservation.payment)
        : undefined,
      createdAt: reservation.createdAt,
      updatedAt: reservation.updatedAt,
    };
  }

  /**
   * Convert multiple Reservation entities to response DTOs
   */
  static toReservationResponseDTOs(
    reservations: any[]
  ): ReservationResponseDTO[] {
    return reservations.map((reservation) =>
      this.toReservationResponseDTO(reservation)
    );
  }

  /**
   * Convert ReservationTable relations to AssignedTableDTOs
   */
  static toAssignedTableDTOs(reservationTables: any[]): AssignedTableDTO[] {
    return reservationTables.map((rt) => ({
      tableId: rt.table.id,
      tableLabel: rt.table.label,
      seats: rt.table.seats,
      extraSeats: rt.extraSeats || undefined,
      totalCapacity: rt.table.seats + (rt.extraSeats || 0),
    }));
  }

  /**
   * Convert Order entity to summary DTO
   */
  static toOrderSummaryDTO(order: any): OrderSummaryDTO {
    return {
      id: order.id,
      totalAmount: Number(order.totalAmount),
      status: order.status,
      itemCount: order.orderItems?.length || undefined,
      createdAt: order.createdAt,
    };
  }

  /**
   * Convert Payment entity to summary DTO
   */
  static toPaymentSummaryDTO(payment: any): PaymentSummaryDTO {
    return {
      id: payment.id,
      amount: Number(payment.amount),
      method: payment.method,
      status: payment.status,
      paidAt: payment.paidAt || undefined,
      createdAt: payment.createdAt,
    };
  }

  /**
   * Create pagination response for reservations
   */
  static createPaginationResponse<T>(
    data: T[],
    total: number,
    page: number,
    limit: number
  ): ReservationPaginationDTO<T> {
    const totalPages = Math.ceil(total / limit);

    return {
      data,
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }

  /**
   * Convert table availability data to availability DTO
   */
  static toReservationAvailabilityDTO(
    dateFrom: Date,
    dateTo: Date | undefined,
    personCount: number,
    availableTables: any[],
    conflictingReservations: any[]
  ): ReservationAvailabilityDTO {
    const processedTables = availableTables.map((table) => {
      const canAccommodate = table.seats >= personCount;
      const extraSeatsNeeded = canAccommodate ? 0 : personCount - table.seats;

      return {
        tableId: table.id,
        label: table.label,
        seats: table.seats,
        status: table.status || "AVAILABLE",
        canAccommodate,
        requiresExtraSeats: !canAccommodate && extraSeatsNeeded <= 2, // Max 2 extra seats
        extraSeatsNeeded,
      };
    });

    // Generate table combinations for larger parties
    const suggestedCombinations = this.generateTableCombinations(
      processedTables.filter((t) => t.status === "AVAILABLE"),
      personCount
    );

    const processedConflicts = conflictingReservations.map((reservation) => ({
      reservationId: reservation.id,
      customerName: reservation.name,
      dateFrom: reservation.dateFrom,
      dateTo: reservation.dateTo || undefined,
      tableLabels:
        reservation.reservationTables?.map((rt: any) => rt.table.label) || [],
    }));

    return {
      dateFrom,
      dateTo,
      personCount,
      isAvailable: processedTables.some(
        (t) => t.canAccommodate || t.requiresExtraSeats
      ),
      availableTables: processedTables,
      suggestedCombinations,
      conflictingReservations: processedConflicts,
    };
  }

  /**
   * Convert dashboard data to dashboard DTO
   */
  static toReservationDashboardDTO(
    upcomingReservations: any[],
    todayStats: any,
    capacityData: any,
    timeSlotData: any[]
  ): ReservationDashboardDTO {
    return {
      upcomingReservations:
        this.toReservationResponseDTOs(upcomingReservations),
      todayStats: {
        totalReservations: todayStats.totalReservations || 0,
        confirmedReservations: todayStats.confirmedReservations || 0,
        pendingReservations: todayStats.pendingReservations || 0,
        arrivedReservations: todayStats.arrivedReservations || 0,
        canceledReservations: todayStats.canceledReservations || 0,
        totalGuests: todayStats.totalGuests || 0,
        averagePartySize: todayStats.averagePartySize || 0,
      },
      capacityUtilization: {
        totalSeats: capacityData.totalSeats || 0,
        reservedSeats: capacityData.reservedSeats || 0,
        availableSeats:
          (capacityData.totalSeats || 0) - (capacityData.reservedSeats || 0),
        utilizationPercentage:
          capacityData.totalSeats > 0
            ? Math.round(
                (capacityData.reservedSeats / capacityData.totalSeats) * 100
              )
            : 0,
      },
      timeSlotAnalysis: timeSlotData.map((slot) => ({
        hour: slot.hour,
        reservationCount: slot.count,
        utilizationRate: slot.utilizationRate || 0,
      })),
    };
  }

  // ===============================================
  // PRIVATE HELPER METHODS
  // ===============================================

  /**
   * Generate optimal table combinations for a given party size
   */
  private static generateTableCombinations(
    availableTables: any[],
    personCount: number
  ): Array<{
    tables: Array<{
      tableId: number;
      label: string;
      seats: number;
      extraSeats?: number;
    }>;
    totalCapacity: number;
    isOptimal: boolean;
  }> {
    const combinations: any[] = [];

    // Single table solutions (with possible extra seats)
    availableTables.forEach((table) => {
      if (table.seats >= personCount) {
        combinations.push({
          tables: [
            {
              tableId: table.tableId,
              label: table.label,
              seats: table.seats,
            },
          ],
          totalCapacity: table.seats,
          isOptimal: true,
        });
      } else if (table.seats + 2 >= personCount) {
        // Max 2 extra seats
        combinations.push({
          tables: [
            {
              tableId: table.tableId,
              label: table.label,
              seats: table.seats,
              extraSeats: personCount - table.seats,
            },
          ],
          totalCapacity: personCount,
          isOptimal: false,
        });
      }
    });

    // Two table combinations
    for (let i = 0; i < availableTables.length; i++) {
      for (let j = i + 1; j < availableTables.length; j++) {
        const table1 = availableTables[i];
        const table2 = availableTables[j];
        const combinedCapacity = table1.seats + table2.seats;

        if (
          combinedCapacity >= personCount &&
          combinedCapacity <= personCount + 4
        ) {
          combinations.push({
            tables: [
              {
                tableId: table1.tableId,
                label: table1.label,
                seats: table1.seats,
              },
              {
                tableId: table2.tableId,
                label: table2.label,
                seats: table2.seats,
              },
            ],
            totalCapacity: combinedCapacity,
            isOptimal: combinedCapacity <= personCount + 2,
          });
        }
      }
    }

    // Sort by optimality and capacity efficiency
    return combinations
      .sort((a, b) => {
        if (a.isOptimal !== b.isOptimal) {
          return a.isOptimal ? -1 : 1;
        }
        return a.totalCapacity - b.totalCapacity;
      })
      .slice(0, 5); // Return top 5 combinations
  }
}
