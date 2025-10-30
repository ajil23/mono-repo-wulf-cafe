import { inject, injectable } from "tsyringe";
import { KitchenRepository } from "../repositories/KitchenRepository";
import { PrepTimeRepository } from "../repositories/PrepTimeRepository";
import { EventBus } from "../../../common/utils/eventBus/EventBus";
import {
  KitchenTicketCreatedEvent,
  OrderItemMarkedReadyEvent,
  OrderReadyForServingEvent,
  OrderAutoServedEvent,
} from "../events/KitchenEvents";
import {
  CreateKitchenTicketDTO,
  KitchenTicketDTO,
  KitchenDashboardDTO,
  MarkOrderItemReadyDTO,
  KitchenTicketSearchFiltersDTO,
  KitchenTicketPaginationDTO,
} from "../dtos/KitchenDTOs";
import { KitchenMapper } from "../mappers/KitchenMapper";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../../common/errors";
import DatabaseService from "../../../config/db";
import logger from "../../../common/utils/logger";

@injectable()
export class KitchenService {
  private readonly AUTO_SERVE_DELAY_MINUTES = 5;

  constructor(
    @inject(DatabaseService) private databaseService: DatabaseService,
    @inject(KitchenRepository) private kitchenRepository: KitchenRepository,
    @inject(PrepTimeRepository) private prepTimeRepository: PrepTimeRepository,
    @inject(EventBus) private eventBus: EventBus
  ) {}

  // ===============================================
  // KITCHEN TICKET MANAGEMENT
  // ===============================================

  async createKitchenTicket(
    data: CreateKitchenTicketDTO
  ): Promise<KitchenTicketDTO> {
    // Validation
    if (!data.orderId) {
      throw new ValidationError("Order ID is required");
    }

    if (!data.orderItems || data.orderItems.length === 0) {
      throw new ValidationError("Order must have items to prepare");
    }

    // Check if ticket already exists
    const existingTicket = await this.kitchenRepository.findByOrderId(
      data.orderId
    );
    if (existingTicket) {
      throw new ConflictError("Kitchen ticket already exists for this order");
    }

    const result = await this.databaseService.transaction(async (tx) => {
      // Create kitchen ticket
      const createdTicket = await this.kitchenRepository.create(data, tx);

      // Create prep time records
      const prepTimePromises = data.orderItems.map((orderItem) =>
        this.prepTimeRepository.create(
          {
            orderItemId: orderItem.orderItemId,
            estimatedMinutes: orderItem.estimatedMinutes || 15,
            startedAt: new Date(),
          },
          tx
        )
      );

      await Promise.all(prepTimePromises);

      return createdTicket;
    });

    // Convert to DTO
    const ticketDTO = KitchenMapper.toKitchenTicketDTO(result);

    // Emit event (multi-table aware)
    try {
      const ticketCreatedEvent = new KitchenTicketCreatedEvent(
        result.id,
        data.orderId,
        data.tableIds ?? null,
        data.tableLabels ?? [],
        data.orderItems.length,
        null
      );

      await this.eventBus.publish(
        KitchenTicketCreatedEvent.name,
        ticketCreatedEvent
      );
    } catch (eventError) {
      logger.error("Failed to emit KitchenTicketCreatedEvent", {
        ticketId: result.id,
        orderId: data.orderId,
        error:
          eventError instanceof Error ? eventError.message : String(eventError),
      });
    }

    logger.info("Kitchen ticket created successfully", {
      ticketId: result.id,
      orderId: data.orderId,
      itemCount: data.orderItems.length,
    });

    return ticketDTO;
  }

  async removeKitchenTicket(orderId: number): Promise<void> {
    const removed = await this.kitchenRepository.deleteByOrderId(orderId);

    if (removed) {
      logger.info("Kitchen ticket removed", { orderId });
    }
  }

  // ===============================================
  // ORDER ITEM STATUS MANAGEMENT
  // ===============================================

  async markOrderItemReady(data: MarkOrderItemReadyDTO): Promise<void> {
    // SINGLE TRANSACTION untuk consistency
    const result = await this.databaseService.transaction(async (tx) => {
      // 1. Get PrepTime record
      const prepTime = await this.prepTimeRepository.findByOrderItemId(
        data.orderItemId,
        tx
      );

      if (!prepTime) {
        throw new NotFoundError("PrepTime record", data.orderItemId);
      }

      // 2. Calculate actual minutes
      const actualMinutes =
        data.actualMinutes ||
        this.calculateActualMinutes(prepTime.startedAt || new Date());

      // SINGLE TIMESTAMP - completedAt sebagai source of truth
      const completedAt = new Date();

      // 3. Update PrepTime (MASTER - Source of Truth)
      await this.prepTimeRepository.updateActualTime(
        data.orderItemId,
        actualMinutes,
        completedAt, // Save ke PrepTime dulu (master)
        tx
      );

      // 4. Get kitchen ticket
      const ticket = await this.kitchenRepository.findByOrderId(
        data.orderId,
        tx
      );

      if (!ticket) {
        throw new NotFoundError("Kitchen ticket", data.orderId);
      }

      // 5. Find order item in ticket
      const orderItem = ticket.orderItems.find(
        (i: any) => i.orderItemId === data.orderItemId
      );

      if (!orderItem) {
        throw new NotFoundError(
          "Order item in kitchen ticket",
          data.orderItemId
        );
      }

      // 6. Update KitchenTicket snapshot (CACHE - Copy dari master)
      await this.kitchenRepository.updateOrderItemStatus(
        ticket.orderId,
        data.orderItemId,
        "READY",
        completedAt,
        actualMinutes,
        tx
      );

      // 7. Return data untuk event emission
      return {
        orderItemId: data.orderItemId,
        orderId: data.orderId,
        actualMinutes,
        completedAt,
        estimatedMinutes: orderItem?.estimatedMinutes,
        menuItemName: orderItem.menuItemName || "Unknown Item",
        ticket,
      };
    });

    logger.info("Item prep time comparison", {
      orderItemId: result.orderItemId,
      estimatedMinutes: result.estimatedMinutes,
      actualMinutes: result.actualMinutes,
      completedAt: result.completedAt,
      onTime: result.actualMinutes <= (result.estimatedMinutes || 15),
    });

    try {
      const itemReadyEvent = new OrderItemMarkedReadyEvent(
        result.orderItemId,
        result.orderId,
        result.menuItemName,
        data.completedByStaffId || null,
        result.actualMinutes
      );

      await this.eventBus.publish(
        OrderItemMarkedReadyEvent.name,
        itemReadyEvent
      );
    } catch (eventError) {
      logger.error("Failed to emit OrderItemMarkedReadyEvent", {
        orderItemId: result.orderItemId,
        orderId: result.orderId,
        error:
          eventError instanceof Error ? eventError.message : String(eventError),
      });
    }

    logger.info("Order item marked as ready", {
      orderItemId: result.orderItemId,
      orderId: result.orderId,
      actualMinutes: result.actualMinutes,
      completedAt: result.completedAt,
      completedByStaffId: data.completedByStaffId,
    });
  }

  // ===============================================
  // ORDER STATUS CHANGE HANDLING
  // ===============================================

  async handleOrderStatusChange(
    orderId: number,
    newStatus: string
  ): Promise<void> {
    if (newStatus === "READY") {
      const ticket = await this.kitchenRepository.findByOrderId(orderId);
      if (ticket) {
        await this.kitchenRepository.update(ticket.id, { status: "READY" });
      }

      const order = ticket?.order;

      // Schedule auto-serve via BullMQ (persistent)
      await this.startAutoServeTimer(
        orderId,
        order?.tableId || null,
        order?.reservationId || null
      );

      try {
        const readyEvent = new OrderReadyForServingEvent(
          orderId,
          ticket?.tableId,
          order.reservationId || null,
          ticket?.tableLabels ?? [],
          ticket?.id || "",
          null
        );

        await this.eventBus.publish(OrderReadyForServingEvent.name, readyEvent);
      } catch (eventError) {
        logger.error("Failed to emit OrderReadyForServingEvent", {
          orderId,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
      }

      logger.info("Order ready - auto-serve scheduled via BullMQ", {
        orderId,
        delayMinutes: this.AUTO_SERVE_DELAY_MINUTES,
      });
    }

    if (newStatus === "SERVED") {
      const ticket = await this.kitchenRepository.findByOrderId(orderId);
      if (ticket) {
        // Update ticket status to SERVED
        await this.kitchenRepository.update(ticket.id, { status: "SERVED" });

        for (const item of ticket.orderItems) {
          const existingCompletedAt = item.completedAt
            ? new Date(item.completedAt)
            : undefined;

          const existingActualMinutes = item.actualMinutes;

          await this.kitchenRepository.updateOrderItemStatus(
            orderId,
            item.orderItemId,
            "SERVED",
            existingCompletedAt,
            existingActualMinutes
          );
        }
      }

      logger.info("Order marked as served", { orderId });
    }
  }

  // ===============================================
  // AUTO-SERVE TIMER MANAGEMENT
  // ===============================================

  async startAutoServeTimer(
    orderId: number,
    tableIds: number[] | null,
    reservationId: number | null
  ): Promise<void> {
    const delayMs = this.AUTO_SERVE_DELAY_MINUTES * 60 * 1000;
    const scheduledFor = new Date(Date.now() + delayMs);

    // Buat event baru (multi-table aware)
    const autoServeEvent = new OrderAutoServedEvent(
      orderId,
      tableIds,
      reservationId,
      scheduledFor,
      this.AUTO_SERVE_DELAY_MINUTES
    );

    try {
      await this.eventBus.publishDelayed(
        OrderAutoServedEvent.name,
        autoServeEvent,
        delayMs
      );

      logger.info("Auto-serve scheduled via BullMQ", {
        orderId,
        tableIds,
        reservationId,
        delayMinutes: this.AUTO_SERVE_DELAY_MINUTES,
        scheduledFor,
      });
    } catch (error) {
      logger.error("Failed to schedule auto-serve via BullMQ", {
        orderId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  // ===============================================
  // KITCHEN DASHBOARD & ANALYTICS
  // ===============================================

  async getKitchenDashboard(): Promise<KitchenDashboardDTO> {
    //  Only fetch TODAY's tickets
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    // Fetch tickets with date filter
    const [preparingTickets, readyTickets, servedTickets] = await Promise.all([
      this.kitchenRepository.findByStatus(
        "PREPARING",
        startOfToday,
        endOfToday
      ),
      this.kitchenRepository.findByStatus("READY", startOfToday, endOfToday),
      this.kitchenRepository.findByStatus("SERVED", startOfToday, endOfToday),
    ]);

    const preparingDTOs = preparingTickets.map((ticket) =>
      KitchenMapper.toKitchenTicketDTO(ticket)
    );

    const readyDTOs = readyTickets.map((ticket) =>
      KitchenMapper.toKitchenTicketDTO(ticket)
    );

    const servedDTOs = servedTickets.map((ticket) =>
      KitchenMapper.toKitchenTicketDTO(ticket)
    );

    // Calculate average prep time for TODAY only
    const stats = await this.prepTimeRepository.getKitchenStats(
      startOfToday,
      endOfToday
    );

    return {
      preparingTickets: preparingDTOs,
      readyTickets: readyDTOs,
      servedTickets: servedDTOs,
      queueCount: preparingDTOs.length,
      averagePrepTime: stats.averageTime,
    };
  }

  async getActiveTickets(): Promise<KitchenTicketDTO[]> {
    // Only TODAY's active tickets
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const activeTickets = await this.kitchenRepository.findActive(
      startOfToday,
      endOfToday
    );

    return activeTickets.map((ticket) =>
      KitchenMapper.toKitchenTicketDTO(ticket)
    );
  }

  async getTicketByOrderId(orderId: number): Promise<KitchenTicketDTO | null> {
    const ticket = await this.kitchenRepository.findByOrderId(orderId);
    return ticket ? KitchenMapper.toKitchenTicketDTO(ticket) : null;
  }

  async getTicketsWithFilters(
    filters: KitchenTicketSearchFiltersDTO,
    page: number = 1,
    limit: number = 20
  ): Promise<KitchenTicketPaginationDTO<KitchenTicketDTO>> {
    const result = await this.kitchenRepository.findWithFilters(
      filters,
      page,
      limit
    );
    const ticketDTOs = result.data.map((ticket) =>
      KitchenMapper.toKitchenTicketDTO(ticket)
    );

    return KitchenMapper.createPaginationResponse(
      ticketDTOs,
      result.total,
      page,
      limit
    );
  }

  // ===============================================
  // KITCHEN ANALYTICS & REPORTING
  // ===============================================

  async getKitchenAnalytics(
    dateFrom: Date,
    dateTo: Date
  ): Promise<{
    queueStats: {
      preparingCount: number;
      readyCount: number;
      totalActive: number;
      averageItemsPerTicket: number;
    };
    completionStats: {
      totalCompleted: number;
      averageCompletionTime: number;
      onTimePercentage: number;
    };
    prepTimeStats: {
      averageTime: number;
      totalCompleted: number;
      onTimePercentage: number;
    };
  }> {
    const [queueStats, completionStats, prepTimeStats] = await Promise.all([
      this.kitchenRepository.getQueueStats(),
      this.kitchenRepository.getCompletionStats(dateFrom, dateTo),
      this.prepTimeRepository.getKitchenStats(dateFrom, dateTo),
    ]);

    return {
      queueStats,
      completionStats,
      prepTimeStats,
    };
  }

  async getTableKitchenStatus(): Promise<
    Map<
      number,
      {
        activeTickets: number;
        preparingItems: number;
        readyItems: number;
      }
    >
  > {
    const ticketsByTable = await this.kitchenRepository.getTicketsByTable();
    const tableStatus = new Map();

    for (const [tableId, tickets] of ticketsByTable.entries()) {
      const activeTickets = tickets.filter(
        (t: any) => t.status === "PREPARING" || t.status === "READY"
      );

      const preparingItems = activeTickets.reduce(
        (sum: number, ticket: any) =>
          sum +
          ticket.orderItems.filter((item: any) => item.status === "PREPARING")
            .length,
        0
      );

      const readyItems = activeTickets.reduce(
        (sum: number, ticket: any) =>
          sum +
          ticket.orderItems.filter((item: any) => item.status === "READY")
            .length,
        0
      );

      tableStatus.set(tableId, {
        activeTickets: activeTickets.length,
        preparingItems,
        readyItems,
      });
    }

    return tableStatus;
  }

  // ===============================================
  // MAINTENANCE OPERATIONS
  // ===============================================

  async performMaintenance(): Promise<{
    ticketsCleanedUp: number;
    oldestTicketRemoved: Date | null;
  }> {
    const cleanupResult = await this.kitchenRepository.cleanup();

    logger.info("Kitchen maintenance completed", {
      ticketsRemoved: cleanupResult.removedCount,
      oldestRemoved: cleanupResult.oldestRemoved,
    });

    return {
      ticketsCleanedUp: cleanupResult.removedCount,
      oldestTicketRemoved: cleanupResult.oldestRemoved,
    };
  }

  // ===============================================
  // PRIVATE HELPER METHODS
  // ===============================================

  private calculateActualMinutes(startedAt: Date): number {
    const now = new Date();
    const diffMs = now.getTime() - startedAt.getTime();
    return Math.round(diffMs / (1000 * 60));
  }
}
