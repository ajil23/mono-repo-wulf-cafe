import { inject, injectable } from "tsyringe";
import { ReservationRepository } from "../repositories/ReservationRepository";
import { TableService } from "../../tables/services/TableService";
import { OrderService } from "../../orders/services/OrderService";
import { ReservationMapper } from "../mappers/ReservationMapper";
import {
  CreateReservationDTO,
  UpdateReservationDTO,
  ReservationResponseDTO,
  ReservationSearchFiltersDTO,
  ReservationPaginationDTO,
  TableAssignmentDTO,
  CreateReservationWithOrderDTO,
  UpdateReservationStatusDTO,
  ReservationAvailabilityDTO,
  ConfirmReservationArrivalDTO,
  ReservationDashboardDTO,
  CancelReservationDTO,
  ModifyReservationDTO,
} from "../dtos/ReservationDTOs";
import DatabaseService from "../../../config/db";
import {
  BusinessLogicError,
  NotFoundError,
  ConflictError,
  ValidationError,
} from "../../../common/errors";
import { EventBus } from "../../../common/utils/eventBus/EventBus";
import {
  ReservationCreatedEvent,
  ReservationArrivedEvent,
  ReservationCanceledEvent,
  ReservationModifiedEvent,
  ReservationExpiredEvent,
} from "../events/ReservationEvents";
import logger from "../../../common/utils/logger";

@injectable()
export class ReservationService {
  private readonly PENDING_EXPIRY_HOURS = 2;
  private readonly DEFAULT_RESERVATION_DURATION_HOURS = 2;
  private readonly MAX_ADVANCE_BOOKING_DAYS = 30;

  constructor(
    @inject(DatabaseService) private databaseService: DatabaseService,
    @inject(ReservationRepository)
    private reservationRepository: ReservationRepository,
    @inject(TableService) private tableService: TableService,
    @inject(OrderService) private orderService: OrderService,
    @inject(EventBus) private eventBus: EventBus
  ) {}

  // ===============================================
  // CORE RESERVATION LIFECYCLE MANAGEMENT
  // ===============================================

  async createReservation(
    data: CreateReservationDTO,
    tableAssignments?: TableAssignmentDTO[]
  ): Promise<ReservationResponseDTO> {
    return await this.databaseService.transaction(async (tx) => {
      // Validate reservation data
      this.validateReservationData(data);

      // Calculate default end time if not provided
      const endTime =
        data.dateTo || this.calculateDefaultEndTime(data.dateFrom);

      // Check table availability if tables specified
      if (tableAssignments && tableAssignments.length > 0) {
        await this.validateTableAvailability(
          data.dateFrom,
          endTime,
          tableAssignments.map((t) => t.tableId),
          undefined,
          tx
        );

        // Validate table capacity
        await this.validateTableCapacity(tableAssignments, data.personCount);
      }

      // Create reservation
      const reservation = await this.reservationRepository.create(data, tx);

      // Assign tables if provided
      if (tableAssignments && tableAssignments.length > 0) {
        await this.reservationRepository.assignTables(
          reservation.id,
          tableAssignments,
          tx
        );

        // Update table statuses to RESERVED
        const tableIds = tableAssignments.map((t) => t.tableId);
        await this.tableService.batchUpdateTableStatus(tableIds, "RESERVED");
      }

      // Get complete reservation data
      const completeReservation =
        await this.reservationRepository.findByIdWithTables(reservation.id, tx);

      const response =
        ReservationMapper.toReservationResponseDTO(completeReservation);

      // Emit event
      try {
        const createdEvent = new ReservationCreatedEvent(
          reservation.id,
          data.name,
          data.personCount,
          data.dateFrom,
          data.dateTo || endTime,
          tableAssignments?.map((t) => t.tableId) || [],
          data.phone,
          data.email
        );

        await this.eventBus.publish(ReservationCreatedEvent.name, createdEvent);
      } catch (eventError) {
        logger.error("Failed to emit ReservationCreatedEvent", {
          reservationId: reservation.id,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
      }

      logger.info("Reservation created successfully", {
        reservationId: reservation.id,
        customerName: data.name,
        personCount: data.personCount,
        dateFrom: data.dateFrom,
        tablesAssigned: tableAssignments?.length || 0,
      });

      return response;
    });
  }

  async createReservationWithOrder(
    data: CreateReservationWithOrderDTO
  ): Promise<{
    reservation: ReservationResponseDTO;
    order: any;
    paymentAmount: number;
    paymentReference: string;
  }> {
    return await this.databaseService.transaction(async (tx) => {
      // Step 1: Validate table assignments have sufficient capacity
      await this.validateTableCapacity(
        data.tableAssignments,
        data.reservation.personCount
      );

      // Step 2: Create reservation with table assignments
      const reservation = await this.createReservation(
        data.reservation,
        data.tableAssignments
      );

      // Step 3: Use EXISTING OrderService method for reservation orders
      const orderResult =
        await this.orderService.createPendingOrderFromReservation({
          reservationId: reservation.id,
          orderItems: data.orderItems,
          customerName: data.reservation.name,
          customerPhone: data.reservation.phone,
          notes: data.reservation.notes,
          source: "RESERVATION",
        });

      logger.info("Reservation with order created successfully", {
        reservationId: reservation.id,
        orderId: orderResult.order.id,
        totalAmount: orderResult.paymentAmount,
      });

      return {
        reservation,
        order: orderResult.order,
        paymentAmount: orderResult.paymentAmount,
        paymentReference: orderResult.paymentReference,
      };
    });
  }

  async confirmReservationArrival(data: ConfirmReservationArrivalDTO): Promise<{
    reservation: ReservationResponseDTO;
    order?: any;
  }> {
    let updatedReservation: any;
    let confirmedOrder: any = undefined;

    const result = await this.databaseService.transaction(async (tx) => {
      const reservation = await this.reservationRepository.findByIdWithTables(
        data.reservationId,
        tx
      );

      if (!reservation)
        throw new NotFoundError("Reservation", data.reservationId);

      if (reservation.status !== "CONFIRMED") {
        throw new BusinessLogicError(
          `Cannot confirm arrival for reservation with status ${reservation.status}`
        );
      }

      // Update reservation status to ARRIVED
      const updated = await this.reservationRepository.updateStatus(
        data.reservationId,
        "ARRIVED",
        tx
      );

      // Update assigned tables to OCCUPIED
      if (
        reservation.reservationTables &&
        reservation.reservationTables.length > 0
      ) {
        const tableIds = reservation.reservationTables.map(
          (rt: any) => rt.tableId
        );
        await this.tableService.batchUpdateTableStatus(tableIds, "OCCUPIED");
      }

      // CHECK: If reservation has order in PENDING_ARRIVAL status, confirm it
      const reservationOrder =
        await this.reservationRepository.getOrderForReservation(
          data.reservationId,
          tx
        );

      let orderResult = undefined;
      if (reservationOrder && reservationOrder.status === "PENDING_ARRIVAL") {
        const tableLabels = reservation.reservationTables?.map(
          (rt: any) => rt.table.label
        );

        orderResult = await this.orderService.confirmReservationOrderArrival(
          reservationOrder.id,
          data.confirmedByStaffId,
          tableLabels
        );

        logger.info("Order activated after customer arrival", {
          reservationId: data.reservationId,
          orderId: reservationOrder.id,
          tableLabels,
        });
      }

      return { reservation: updated, order: orderResult };
    });

    updatedReservation = result.reservation;
    confirmedOrder = result.order;

    // Emit event
    try {
      const arrivedEvent = new ReservationArrivedEvent(
        data.reservationId,
        updatedReservation.name,
        data.arrivedAt,
        data.confirmedByStaffId,
        data.actualPersonCount
      );

      await this.eventBus.publish(ReservationArrivedEvent.name, arrivedEvent);
    } catch (eventError) {
      logger.error("Failed to emit ReservationArrivedEvent", {
        reservationId: data.reservationId,
        error:
          eventError instanceof Error ? eventError.message : String(eventError),
      });
    }

    const completeReservation =
      await this.reservationRepository.findByIdWithTables(data.reservationId);

    const response = {
      reservation:
        ReservationMapper.toReservationResponseDTO(completeReservation),
      order: confirmedOrder,
    };

    logger.info("Reservation arrival confirmed", {
      reservationId: data.reservationId,
      hasOrder: !!confirmedOrder,
      orderActivated: !!confirmedOrder,
    });

    return response;
  }

  async cancelReservation(data: CancelReservationDTO): Promise<void> {
    let canceledReservation: any;

    const result = await this.databaseService.transaction(async (tx) => {
      const reservation = await this.reservationRepository.findByIdWithTables(
        data.reservationId,
        tx
      );

      if (!reservation)
        throw new NotFoundError("Reservation", data.reservationId);

      if (reservation.status === "CANCELED") {
        throw new BusinessLogicError("Reservation is already canceled");
      }

      // Check if reservation has order - we can cancel if it's PENDING_ARRIVAL
      const reservationOrder =
        await this.reservationRepository.getOrderForReservation(
          data.reservationId,
          tx
        );

      if (
        reservationOrder &&
        !["PENDING_ARRIVAL"].includes(reservationOrder.status)
      ) {
        throw new BusinessLogicError(
          "Cannot cancel reservation with active order. Cancel order first."
        );
      }

      // If order exists in PENDING_ARRIVAL, it will be handled by order cancellation flow
      if (reservationOrder && reservationOrder.status === "PENDING_ARRIVAL") {
        // The order cancellation will trigger stock reserve release automatically
        await this.orderService.handlePaymentFailure(
          reservationOrder.id,
          `Reservation canceled: ${data.reason}`
        );
      }

      // Cancel reservation
      const canceled = await this.reservationRepository.updateStatus(
        data.reservationId,
        "CANCELED",
        tx
      );

      // Release tables
      if (
        reservation.reservationTables &&
        reservation.reservationTables.length > 0
      ) {
        const tableIds = reservation.reservationTables.map(
          (rt: any) => rt.tableId
        );
        await this.tableService.batchUpdateTableStatus(tableIds, "AVAILABLE");
      }

      return canceled;
    });

    canceledReservation = result;

    // Emit event
    try {
      const canceledEvent = new ReservationCanceledEvent(
        data.reservationId,
        canceledReservation.name,
        data.reason,
        data.canceledByStaffId
      );

      await this.eventBus.publish(ReservationCanceledEvent.name, canceledEvent);
    } catch (eventError) {
      logger.error("Failed to emit ReservationCanceledEvent", {
        reservationId: data.reservationId,
        error:
          eventError instanceof Error ? eventError.message : String(eventError),
      });
    }

    logger.info("Reservation canceled successfully", {
      reservationId: data.reservationId,
      reason: data.reason,
      canceledByStaffId: data.canceledByStaffId,
    });
  }

  async expireReservation(data: CancelReservationDTO): Promise<void> {
    let expiredReservation: any;

    const result = await this.databaseService.transaction(async (tx) => {
      const reservation = await this.reservationRepository.findByIdWithTables(
        data.reservationId,
        tx
      );

      if (!reservation)
        throw new NotFoundError("Reservation", data.reservationId);

      if (reservation.status === "EXPIRED") {
        throw new BusinessLogicError("Reservation is already expired");
      }

      const expired = await this.reservationRepository.updateStatus(
        data.reservationId,
        "EXPIRED",
        tx
      );

      if (
        reservation.reservationTables &&
        reservation.reservationTables.length > 0
      ) {
        const tableIds = reservation.reservationTables.map(
          (rt: any) => rt.tableId
        );
        await this.tableService.batchUpdateTableStatus(tableIds, "AVAILABLE");
      }

      return expired;
    });

    expiredReservation = result;

    try {
      const expiredEvent = new ReservationCanceledEvent(
        data.reservationId,
        expiredReservation.name,
        data.reason,
        data.canceledByStaffId ?? 0
      );

      await this.eventBus.publish(ReservationCanceledEvent.name, expiredEvent);
    } catch (eventError) {
      logger.error("Failed to emit ReservationCanceledEvent (expired)", {
        reservationId: data.reservationId,
        error:
          eventError instanceof Error ? eventError.message : String(eventError),
      });
    }

    logger.info("Reservation expired successfully", {
      reservationId: data.reservationId,
      reason: data.reason,
      canceledByStaffId: data.canceledByStaffId,
    });
  }

  // ===============================================
  // RESERVATION QUERYING & STATUS MANAGEMENT
  // ===============================================

  async getReservationById(
    reservationId: number
  ): Promise<ReservationResponseDTO> {
    const reservation = await this.reservationRepository.findByIdWithTables(
      reservationId
    );
    if (!reservation) throw new NotFoundError("Reservation", reservationId);

    return ReservationMapper.toReservationResponseDTO(reservation);
  }

  async getReservationsWithFilters(
    filters: ReservationSearchFiltersDTO,
    page: number = 1,
    limit: number = 20
  ): Promise<ReservationPaginationDTO<ReservationResponseDTO>> {
    const result = await this.reservationRepository.findWithFilters(
      filters,
      page,
      limit
    );

    const reservations = result.data.map((reservation) =>
      ReservationMapper.toReservationResponseDTO(reservation)
    );

    return ReservationMapper.createPaginationResponse(
      reservations,
      result.total,
      page,
      limit
    );
  }

  async updateReservation(
    id: number,
    data: UpdateReservationDTO
  ): Promise<ReservationResponseDTO> {
    // Find the existing reservation
    const existingReservation = await this.reservationRepository.findById(id);
    if (!existingReservation) throw new NotFoundError("Reservation", id);

    // Update the reservation
    const updatedReservation = await this.reservationRepository.update(id, {
      name: data.name,
      phone: data.phone,
      email: data.email,
      dateFrom: data.dateFrom,
      dateTo: data.dateTo,
      personCount: data.personCount,
      notes: data.notes,
    });

    // Get complete reservation data
    const completeReservation =
      await this.reservationRepository.findByIdWithTables(id);

    const response =
      ReservationMapper.toReservationResponseDTO(completeReservation);

    logger.info("Reservation updated successfully", {
      reservationId: id,
      customerName: data.name || existingReservation.name,
    });

    return response;
  }

  async modifyReservation(
    data: ModifyReservationDTO
  ): Promise<ReservationResponseDTO> {
    return await this.databaseService.transaction(async (tx) => {
      // Find the existing reservation
      const existingReservation = await this.reservationRepository.findById(
        data.reservationId,
        tx
      );
      if (!existingReservation)
        throw new NotFoundError("Reservation", data.reservationId);

      // Prepare update data
      const updateData: any = {};
      if (data.newDateFrom) {
        this.validateReservationDate(data.newDateFrom);
        updateData.dateFrom = data.newDateFrom;
      }
      if (data.newDateTo) {
        this.validateReservationDate(data.newDateTo);
        if (
          data.newDateTo <= (data.newDateFrom || existingReservation.dateFrom)
        ) {
          throw new BusinessLogicError("End time must be after start time");
        }
        updateData.dateTo = data.newDateTo;
      }
      if (data.newPersonCount !== undefined) {
        this.validatePersonCount(data.newPersonCount);
        updateData.personCount = data.newPersonCount;
      }

      // Check table availability if dates changed
      if (updateData.dateFrom || updateData.dateTo) {
        const dateFrom = updateData.dateFrom || existingReservation.dateFrom;
        const dateTo =
          updateData.dateTo ||
          existingReservation.dateTo ||
          this.calculateDefaultEndTime(dateFrom);

        // Get assigned tables for checking availability
        const assignedTables =
          await this.reservationRepository.getTableAssignments(
            data.reservationId,
            tx
          );
        const tableIds = assignedTables.map((rt: any) => rt.tableId);

        if (tableIds.length > 0) {
          await this.validateTableAvailability(
            dateFrom,
            dateTo,
            tableIds,
            data.reservationId,
            tx
          );
        }
      }

      // Update the reservation
      const updatedReservation = await this.reservationRepository.update(
        data.reservationId,
        updateData,
        tx
      );

      // Update table assignments if provided
      if (data.newTableAssignments && data.newTableAssignments.length > 0) {
        // Validate table capacity
        await this.validateTableCapacity(
          data.newTableAssignments,
          updateData.personCount || existingReservation.personCount
        );

        // Update table assignments
        await this.reservationRepository.assignTables(
          data.reservationId,
          data.newTableAssignments,
          tx
        );

        // Update old table statuses back to AVAILABLE, new tables to RESERVED
        const oldTableIds = (
          await this.reservationRepository.getTableAssignments(
            data.reservationId,
            tx
          )
        ).map((rt: any) => rt.tableId);
        const newTableIds = data.newTableAssignments.map((t) => t.tableId);

        // Release old tables that are no longer assigned
        const tablesToRelease = oldTableIds.filter(
          (id: number) => !newTableIds.includes(id)
        );
        if (tablesToRelease.length > 0) {
          await this.tableService.batchUpdateTableStatus(
            tablesToRelease,
            "AVAILABLE"
          );
        }

        // Reserve new tables that weren't previously assigned
        const tablesToReserve = newTableIds.filter(
          (id: number) => !oldTableIds.includes(id)
        );
        if (tablesToReserve.length > 0) {
          await this.tableService.batchUpdateTableStatus(
            tablesToReserve,
            "RESERVED"
          );
        }
      }

      // Get complete reservation data
      const completeReservation =
        await this.reservationRepository.findByIdWithTables(
          data.reservationId,
          tx
        );

      const response =
        ReservationMapper.toReservationResponseDTO(completeReservation);

      // Emit modification event
      try {
        const modifications = {
          dateFrom: updateData.dateFrom,
          dateTo: updateData.dateTo,
          personCount: updateData.personCount,
          tableIds: data.newTableAssignments?.map((t) => t.tableId),
        };

        const modifiedEvent = new ReservationModifiedEvent(
          data.reservationId,
          completeReservation.name,
          modifications,
          data.modifiedByStaffId,
          data.reason
        );

        await this.eventBus.publish(
          ReservationModifiedEvent.name,
          modifiedEvent
        );
      } catch (eventError) {
        logger.error("Failed to emit ReservationModifiedEvent", {
          reservationId: data.reservationId,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
      }

      logger.info("Reservation modified successfully", {
        reservationId: data.reservationId,
        modifiedByStaffId: data.modifiedByStaffId,
        reason: data.reason,
      });

      return response;
    });
  }

  async updateReservationStatus(
    data: UpdateReservationStatusDTO
  ): Promise<ReservationResponseDTO> {
    const reservation = await this.reservationRepository.findById(
      data.reservationId
    );
    if (!reservation)
      throw new NotFoundError("Reservation", data.reservationId);

    this.validateStatusTransition(reservation.status, data.newStatus);

    const updated = await this.reservationRepository.updateStatus(
      data.reservationId,
      data.newStatus
    );

    const completeReservation =
      await this.reservationRepository.findByIdWithTables(data.reservationId);

    return ReservationMapper.toReservationResponseDTO(completeReservation);
  }

  // ===============================================
  // TABLE AVAILABILITY & MANAGEMENT
  // ===============================================

  async checkAvailability(
    dateFrom: Date,
    dateTo: Date | undefined,
    personCount: number
  ): Promise<ReservationAvailabilityDTO> {
    // Validate inputs
    this.validateReservationDate(dateFrom);
    this.validatePersonCount(personCount);

    if (dateTo && dateTo <= dateFrom) {
      throw new BusinessLogicError("End time must be after start time");
    }

    const endTime = dateTo || this.calculateDefaultEndTime(dateFrom);

    // Get all available tables
    const availableTables = await this.tableService.getAvailableTables();

    // Get conflicting reservations for all tables
    const allTableIds = availableTables.map((table) => table.id);
    const conflictingReservations =
      await this.reservationRepository.findConflictingReservations(
        dateFrom,
        endTime,
        allTableIds
      );

    // Filter out tables with conflicts
    const conflictedTableIds = new Set(
      conflictingReservations.flatMap(
        (reservation) =>
          reservation.reservationTables?.map((rt: any) => rt.tableId) || []
      )
    );

    const trulyAvailableTables = availableTables.filter(
      (table) => !conflictedTableIds.has(table.id)
    );

    return ReservationMapper.toReservationAvailabilityDTO(
      dateFrom,
      endTime,
      personCount,
      trulyAvailableTables,
      conflictingReservations
    );
  }

  async getDashboard(): Promise<ReservationDashboardDTO> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const nextWeek = new Date(today);
    nextWeek.setDate(nextWeek.getDate() + 7);

    // Get upcoming reservations
    const upcomingReservations =
      await this.reservationRepository.findUpcomingReservations(
        today,
        nextWeek
      );

    // Get today's statistics
    const todayStats =
      await this.reservationRepository.getReservationStatistics(
        today,
        tomorrow
      );

    // Get capacity utilization
    const capacityData =
      await this.reservationRepository.getTodayCapacityUtilization(today);
    const allTables = await this.tableService.getAllTables();
    const totalSeats = allTables.data.reduce(
      (sum, table) => sum + table.seats,
      0
    );

    // Get time slot analysis
    const timeSlotData = await this.reservationRepository.getPopularTimeSlots(
      today,
      tomorrow
    );

    return ReservationMapper.toReservationDashboardDTO(
      upcomingReservations,
      todayStats,
      { ...capacityData, totalSeats },
      timeSlotData
    );
  }

  // ===============================================
  // MAINTENANCE & CLEANUP OPERATIONS
  // ===============================================

  async expirePendingReservations(): Promise<number> {
    const expiryTime = new Date();
    expiryTime.setHours(expiryTime.getHours() - this.PENDING_EXPIRY_HOURS);

    const expiredReservations =
      await this.reservationRepository.findExpiredPendingReservations(
        expiryTime
      );

    let expiredCount = 0;

    for (const reservation of expiredReservations) {
      try {
        await this.cancelReservation({
          reservationId: reservation.id,
          reason: "Automatically expired - no confirmation received",
          canceledByStaffId: 0, // System cancellation
        });

        // Emit expiry event
        const expiredEvent = new ReservationExpiredEvent(
          reservation.id,
          reservation.name,
          expiryTime
        );

        await this.eventBus.publish(ReservationExpiredEvent.name, expiredEvent);

        expiredCount++;
      } catch (error) {
        logger.error("Failed to expire reservation", {
          reservationId: reservation.id,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    if (expiredCount > 0) {
      logger.info("Expired pending reservations", {
        count: expiredCount,
        expiryThresholdHours: this.PENDING_EXPIRY_HOURS,
      });
    }

    return expiredCount;
  }

  // ===============================================
  // PRIVATE VALIDATION METHODS
  // ===============================================

  private validateReservationData(data: CreateReservationDTO): void {
    if (!data.name?.trim()) {
      throw new ValidationError("Customer name is required");
    }

    this.validatePersonCount(data.personCount);
    this.validateReservationDate(data.dateFrom);

    if (data.dateTo && data.dateTo <= data.dateFrom) {
      throw new ValidationError("End time must be after start time");
    }

    if (data.email && !this.isValidEmail(data.email)) {
      throw new ValidationError("Invalid email format");
    }

    if (data.phone && !this.isValidPhone(data.phone)) {
      throw new ValidationError("Invalid phone format");
    }
  }

  private validateReservationDate(date: Date): void {
    const now = new Date();

    if (date < now) {
      throw new BusinessLogicError("Reservation date cannot be in the past");
    }

    const maxAdvanceDate = new Date();
    maxAdvanceDate.setDate(
      maxAdvanceDate.getDate() + this.MAX_ADVANCE_BOOKING_DAYS
    );

    if (date > maxAdvanceDate) {
      throw new BusinessLogicError(
        `Reservations can only be made up to ${this.MAX_ADVANCE_BOOKING_DAYS} days in advance`
      );
    }
  }

  private validatePersonCount(count: number): void {
    if (!Number.isInteger(count) || count <= 0) {
      throw new ValidationError("Person count must be a positive integer");
    }

    if (count > 20) {
      throw new BusinessLogicError("Maximum party size is 20 people");
    }
  }

  private async validateTableAvailability(
    dateFrom: Date,
    dateTo: Date,
    tableIds: number[],
    excludeReservationId?: number,
    tx?: any
  ): Promise<void> {
    const conflicts =
      await this.reservationRepository.findConflictingReservations(
        dateFrom,
        dateTo,
        tableIds,
        excludeReservationId,
        tx
      );

    if (conflicts.length > 0) {
      const conflictDetails = conflicts
        .map((c) => `${c.name} (${c.dateFrom.toISOString()})`)
        .join(", ");

      throw new ConflictError(
        `Tables are not available for the selected time. Conflicts: ${conflictDetails}`
      );
    }
  }

  private async validateTableCapacity(
    tableAssignments: TableAssignmentDTO[],
    personCount: number
  ): Promise<void> {
    const tableIds = tableAssignments.map((assignment) => assignment.tableId);
    const tables = await this.tableService.getTablesByIds(tableIds);

    const tableMap = new Map(tables.map((t) => [t.id, t]));

    const totalCapacity = tableAssignments.reduce((sum, assignment) => {
      const table = tableMap.get(assignment.tableId);
      if (!table) {
        throw new NotFoundError("Table", assignment.tableId);
      }
      return sum + table.seats + (assignment.extraSeats || 0);
    }, 0);

    if (totalCapacity < personCount) {
      throw new BusinessLogicError(
        `Assigned tables can accommodate ${totalCapacity} people, but ${personCount} people are expected`
      );
    }
  }

  private validateStatusTransition(
    currentStatus: string,
    newStatus: string
  ): void {
    const validTransitions: Record<string, string[]> = {
      PENDING: ["CONFIRMED", "CANCELED"],
      CONFIRMED: ["ARRIVED", "CANCELED"],
      ARRIVED: ["COMPLETED", "CANCELED"],
      COMPLETED: [],
      CANCELED: [],
      EXPIRED: [],
    };

    const allowedStatuses = validTransitions[currentStatus] || [];

    if (!allowedStatuses.includes(newStatus)) {
      throw new BusinessLogicError(
        `Invalid status transition from ${currentStatus} to ${newStatus}`
      );
    }
  }

  private calculateDefaultEndTime(startTime: Date): Date {
    const endTime = new Date(startTime);
    endTime.setHours(
      endTime.getHours() + this.DEFAULT_RESERVATION_DURATION_HOURS
    );
    return endTime;
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  private isValidPhone(phone: string): boolean {
    const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
    return phoneRegex.test(phone.replace(/[\s\-\(\)]/g, ""));
  }
}
