import { inject, injectable } from "tsyringe";
import { OrderRepository } from "../repositories/OrderRepository";
import { OrderItemRepository } from "../repositories/OrderItemRepository";
import { CustomerMenuService } from "../../menu/services/CustomerMenuService";
import { StockReserveService } from "../../inventory/services/StockReserveService";
import { getStockReserveWorker } from "../../inventory/initStockReserveEvents";
import { TableService } from "../../tables/services/TableService";
import { OrderMapper } from "../mappers/OrderMapper";
import {
  CreateOrderFromQRDTO,
  CreateOrderFromReservationDTO,
  OrderResponseDTO,
  UpdateOrderStatusDTO,
  OrderSearchFiltersDTO,
  OrderPaginationDTO,
  CreateWalkInOrderDTO,
} from "../dtos/OrderDTOs";
import DatabaseService from "../../../config/db";
import {
  AuthorizationError,
  BusinessLogicError,
  NotFoundError,
  ValidationError,
  WorkflowError,
} from "../../../common/errors";
import { EventBus } from "../../../common/utils/eventBus/EventBus";
import {
  OrderCreatedEvent,
  OrderStatusChangedEvent,
  OrderCanceledEvent,
} from "../events/OrderEvents";
import logger from "../../../common/utils/logger";
import { GuestSessionRepository } from "../../../common/db/GuestSessionRepository";
import { OrderItemStatus } from "../../../../prisma/generated/prisma";

@injectable()
export class OrderService {
  constructor(
    @inject(DatabaseService) private databaseService: DatabaseService,
    @inject(OrderRepository) private orderRepository: OrderRepository,
    @inject(OrderItemRepository)
    private orderItemRepository: OrderItemRepository,
    @inject(GuestSessionRepository)
    private guestSessionRepository: GuestSessionRepository,
    @inject(CustomerMenuService) private menuService: CustomerMenuService,
    @inject(StockReserveService)
    private stockReserveService: StockReserveService,
    @inject(TableService) private tableService: TableService,
    @inject(EventBus) private eventBus: EventBus
  ) {}

  // ===============================================
  // PHASE 1: PRE-PAYMENT ORDER CREATION
  // ===============================================

  async createPendingOrderFromQR(data: CreateOrderFromQRDTO): Promise<{
    order: OrderResponseDTO;
    paymentAmount: number;
    paymentReference: string;
  }> {
    return await this.databaseService.transaction(async (tx) => {
      // === Step 1: Validate session & table ===
      const guestSession = await this.guestSessionRepository.findById(
        data.guestSessionId,
        tx
      );

      if (!guestSession) {
        throw new BusinessLogicError(
          "Guest session tidak ditemukan atau sudah expired"
        );
      }

      const primaryTableId = data.tableIds[0];
      if (guestSession.tableId !== primaryTableId) {
        throw new BusinessLogicError("QR code tidak sesuai dengan meja ini");
      }

      // === Step 2: clear expiredAt ===
      await this.guestSessionRepository.markAsActive(guestSession.id, tx);

      // === Step 3: Calculate totals ===
      const orderPreparation = await this.prepareOrderCalculation(
        data.orderItems
      );

      // === Step 4: Create order ===
      const order = await this.orderRepository.create(
        {
          ...data,
          totalAmount: orderPreparation.totalAmount,
          guestSessionId: guestSession.id,
        },
        tx
      );

      await this.orderRepository.assignTables(order.id, data.tableIds, tx);

      // === Step 5: Link order ke session ===
      await this.guestSessionRepository.linkOrder(
        order.id,
        guestSession.id,
        tx
      );

      // === Step 6: Update table OCCUPIED ===
      await this.tableService.batchUpdateTableStatus(
        data.tableIds,
        "OCCUPIED",
        data.createdByStaffId
      );

      // === Step 7: Create order items ===
      const orderItems = await this.orderItemRepository.batchCreate(
        order.id,
        orderPreparation.itemsWithPrices,
        tx
      );

      // === Step 8: Reserve ingredient ===
      const ingredientRequirements = await this.calculateIngredientRequirements(
        orderItems
      );

      // CHANGED: 7 minutes timeout (was 15)
      const reserveResult = await this.stockReserveService.reserveStockForOrder(
        order.id,
        ingredientRequirements.map((req) => ({
          ingredientId: req.ingredientId,
          quantity: req.totalRequired,
        })),
        7
      );

      if (!reserveResult.success) {
        await this.orderItemRepository.batchUpdateStatus(
          orderItems.map((item) => item.id),
          "CANCELED",
          undefined,
          tx
        );

        await this.orderRepository.updateStatus(order.id, "CANCELED", tx);

        const insufficientItems = reserveResult.insufficientIngredients?.map(
          (ing) =>
            `${ing.ingredientName} (need ${ing.required}, available ${ing.available})`
        );

        throw new BusinessLogicError(
          "Maaf, beberapa menu yang Anda pilih sedang tidak tersedia. Silakan pilih menu lain atau kurangi jumlah pesanan."
        );
      }

      // === Step 9: Schedule auto-release ===
      // CHANGED: 7 minutes (was 15)
      const SEVEN_MINUTES = 7 * 60 * 1000;
      await getStockReserveWorker().scheduleReleaseForOrder(
        order.id,
        SEVEN_MINUTES
      );

      // === Step 10: Generate payment reference ===
      const paymentReference = this.generatePaymentReference(
        order.id,
        order.source
      );

      // === Step 11: Mapping response DTO ===
      const response = OrderMapper.toOrderResponseDTO(order);
      response.orderItems = OrderMapper.toOrderItemResponseDTOs(orderItems);

      logger.info("Pending order created and linked to guest session", {
        orderId: order.id,
        tableId: data.tableIds,
        guestSessionId: guestSession.id,
        totalAmount: orderPreparation.totalAmount,
        reservedIngredients: reserveResult.reservations?.length,
      });

      return {
        order: response,
        paymentAmount: orderPreparation.totalAmount,
        paymentReference,
      };
    });
  }

  async createWalkInOrder(data: CreateWalkInOrderDTO): Promise<{
    order: OrderResponseDTO;
    paymentAmount: number;
    paymentReference: string;
  }> {
    return await this.databaseService.transaction(async (tx) => {
      // === Step 1: Validate tables available ===
      const tables = await this.tableService.getTablesByIds(data.tableIds);
      const unavailableTables = tables.filter((t) => t.status !== "AVAILABLE");
      if (unavailableTables.length > 0) {
        throw new BusinessLogicError(
          `Tables not available: ${unavailableTables
            .map((t) => t.label)
            .join(", ")}`
        );
      }

      // === Step 2: Calculate totals ===
      const orderPreparation = await this.prepareOrderCalculation(
        data.orderItems
      );

      // === Step 3: Create order ===
      const order = await this.orderRepository.create(
        {
          ...data,
          totalAmount: orderPreparation.totalAmount,
        },
        tx
      );

      // === Step 4: Assign tables via OrderTable ===
      await this.orderRepository.assignTables(order.id, data.tableIds, tx);

      // === Step 5: Update tables to OCCUPIED ===
      await this.tableService.batchUpdateTableStatus(
        data.tableIds,
        "OCCUPIED",
        data.createdByStaffId
      );

      // === Step 6: Create order items ===
      const orderItems = await this.orderItemRepository.batchCreate(
        order.id,
        orderPreparation.itemsWithPrices,
        tx
      );

      // === Step 7: Reserve stock (same as QR/Reservation) ===
      const ingredientRequirements = await this.calculateIngredientRequirements(
        orderItems
      );
      const reserveResult = await this.stockReserveService.reserveStockForOrder(
        order.id,
        ingredientRequirements.map((req) => ({
          ingredientId: req.ingredientId,
          quantity: req.totalRequired,
        })),
        7 // 7 minutes timeout
      );

      if (!reserveResult.success) {
        // Rollback: cancel order items and order
        await this.orderItemRepository.batchUpdateStatus(
          orderItems.map((item) => item.id),
          "CANCELED",
          undefined,
          tx
        );
        await this.orderRepository.updateStatus(order.id, "CANCELED", tx);

        const insufficientItems = reserveResult.insufficientIngredients?.map(
          (ing) =>
            `${ing.ingredientName} (need ${ing.required}, available ${ing.available})`
        );

        throw new BusinessLogicError(
          "Maaf, beberapa menu yang Anda pilih sedang tidak tersedia. Silakan pilih menu lain atau kurangi jumlah pesanan."
        );
      }

      // === Step 8: Schedule auto-release (15 min for walkin) ===
      const FIFTEEN_MINUTES = 15 * 60 * 1000;
      const SEVEN_MINUTES = 7 * 60 * 1000;
      await getStockReserveWorker().scheduleReleaseForOrder(
        order.id,
        SEVEN_MINUTES
      );

      // === Step 9: Get table labels for kitchen ===
      const tableLabels = tables.map((t) => t.label);

      // === Step 10: Generate payment reference (no paymentService here) ===
      const paymentReference = this.generatePaymentReference(
        order.id,
        "WALK_IN"
      );

      logger.info("Walk-in order created and waiting for payment", {
        orderId: order.id,
        tableIds: data.tableIds,
        paymentReference,
      });

      // === Step 11: Map response ===
      const response = OrderMapper.toOrderResponseDTO(order);
      response.orderItems = OrderMapper.toOrderItemResponseDTOs(orderItems);

      return {
        order: response,
        paymentAmount: orderPreparation.totalAmount,
        paymentReference,
      };
    });
  }

  async createPendingOrderFromReservation(
    data: CreateOrderFromReservationDTO
  ): Promise<{
    order: OrderResponseDTO;
    paymentAmount: number;
    paymentReference: string;
  }> {
    return await this.databaseService.transaction(async (tx) => {
      // Step 1: Calculate order totals
      const orderPreparation = await this.prepareOrderCalculation(
        data.orderItems
      );

      // Step 3: Create pending reservation order
      const order = await this.orderRepository.create(
        {
          ...data,
          totalAmount: orderPreparation.totalAmount,
        },
        tx
      );

      // Step 4: Create order items
      const orderItems = await this.orderItemRepository.batchCreate(
        order.id,
        orderPreparation.itemsWithPrices,
        tx
      );

      // Step 5: Calculate ingredient requirements
      const ingredientRequirements = await this.calculateIngredientRequirements(
        orderItems
      );

      // Step 6: RESERVE STOCK
      const reserveResult = await this.stockReserveService.reserveStockForOrder(
        order.id,
        ingredientRequirements.map((req) => ({
          ingredientId: req.ingredientId,
          quantity: req.totalRequired,
        })),
        180
      );

      // If reserve failed, reject order
      if (!reserveResult.success) {
        await this.orderItemRepository.batchUpdateStatus(
          orderItems.map((item) => item.id),
          "CANCELED",
          undefined,
          tx
        );

        await this.orderRepository.updateStatus(order.id, "CANCELED", tx);

        const insufficientItems = reserveResult.insufficientIngredients?.map(
          (ing) =>
            `${ing.ingredientName} (need ${ing.required}, available ${ing.available})`
        );

        throw new BusinessLogicError(
          "Maaf, beberapa menu yang Anda pilih sedang tidak tersedia. Silakan pilih menu lain atau kurangi jumlah pesanan."
        );
      }

      // Step 7: Schedule auto-release job
      const THREE_HOURS = 3 * 60 * 60 * 1000; // 10,800,000 ms
      await getStockReserveWorker().scheduleReleaseForOrder(
        order.id,
        THREE_HOURS
      );

      // Step 8: Generate payment reference
      const paymentReference = this.generatePaymentReference(
        order.id,
        order.source
      );

      const response = OrderMapper.toOrderResponseDTO(order);
      response.orderItems = OrderMapper.toOrderItemResponseDTOs(orderItems);

      logger.info("Pending reservation order created with stock reserved", {
        orderId: order.id,
        reservationId: data.reservationId,
        totalAmount: orderPreparation.totalAmount,
        reservedIngredients: reserveResult.reservations?.length,
      });

      return {
        order: response,
        paymentAmount: orderPreparation.totalAmount,
        paymentReference,
      };
    });
  }

  // ===============================================
  // RESERVATION ORDER MANAGEMENT
  // ===============================================

  async confirmReservationOrderArrival(
    orderId: number,
    confirmedByStaffId: number,
    tableLabels?: string[]
  ): Promise<OrderResponseDTO> {
    let confirmedOrder: any;
    let orderItems: any[];
    let shouldEmitOrderCreated = false;
    let orderEventPayload: any = null;

    const transactionResult = await this.databaseService.transaction(
      async (tx) => {
        const order = await this.orderRepository.findById(orderId, tx);
        if (!order) throw new NotFoundError("Order", orderId);

        if (order.source !== "RESERVATION") {
          throw new BusinessLogicError(
            "This method is only for reservation orders"
          );
        }

        if (order.status !== "PENDING_ARRIVAL") {
          throw new WorkflowError(order.status, "confirm arrival");
        }

        const items = await this.orderItemRepository.findByOrderId(orderId, tx);
        if (items.length === 0) {
          throw new BusinessLogicError("Order has no items");
        }

        // Convert reserve to deduct (same as existing payment confirmation)
        await this.stockReserveService.convertReserveToDeduct(
          orderId,
          items.map((item) => ({ id: item.id, menuItemId: item.menuItemId }))
        );

        // Cancel scheduled release job
        await getStockReserveWorker().cancelScheduledRelease(orderId);

        // Update order status to PREPARING
        const updated = await this.orderRepository.updateStatus(
          orderId,
          "PREPARING",
          tx
        );

        await this.orderItemRepository.batchUpdateStatus(
          items.map((item) => item.id),
          "PREPARING",
          undefined,
          tx
        );

        // Get menu items for kitchen ticket
        const menuItemIds = items.map((item) => item.menuItemId);
        const menuItems = await this.menuService.getMenuItemsBasicInfo(
          menuItemIds
        );

        const orderItemsForEvent = items.map((item) => {
          const menuItem = menuItems.find((m) => m.id === item.menuItemId);
          return {
            orderItemId: item.id,
            menuItemId: item.menuItemId,
            menuItemName: menuItem?.name || "Unknown Item",
            qty: item.qty,
            notes: item.note || undefined,
            estimatedMinutes: menuItem?.estimatedPrepMinutes || 15,
            ingredients:
              menuItem?.ingredients.map((ing) => ({
                ingredientId: ing.id,
                ingredientName: ing.name,
                qty: ing.qty * item.qty,
                unit: ing.unit,
              })) || [],
          };
        });

        return {
          order: updated,
          items: items,
          shouldEmitEvent: true,
          orderEventPayload: {
            orderItems: orderItemsForEvent,
            tableLabels,
            customerName: order.customerName,
            notes: order.notes,
          },
        };
      }
    );

    confirmedOrder = transactionResult.order;
    orderItems = transactionResult.items;
    shouldEmitOrderCreated = transactionResult.shouldEmitEvent;
    orderEventPayload = transactionResult.orderEventPayload;

    // Emit OrderCreatedEvent for kitchen (same as payment confirmation)
    if (shouldEmitOrderCreated && orderEventPayload) {
      try {
        const orderCreatedEvent = new OrderCreatedEvent(
          confirmedOrder.id,
          confirmedOrder.source,
          confirmedOrder.tableId,
          confirmedOrder.reservationId,
          Number(confirmedOrder.totalAmount),
          orderItems.length,
          confirmedByStaffId,
          orderEventPayload.orderItems,
          orderEventPayload.tableLabels,
          orderEventPayload.customerName,
          orderEventPayload.notes
        );

        await this.eventBus.publish(OrderCreatedEvent.name, orderCreatedEvent);
      } catch (eventError) {
        logger.error(
          "Failed to emit OrderCreatedEvent from arrival confirmation",
          {
            orderId: confirmedOrder.id,
            error:
              eventError instanceof Error
                ? eventError.message
                : String(eventError),
          }
        );
      }
    }

    const response = OrderMapper.toOrderResponseDTO(confirmedOrder);
    response.orderItems = OrderMapper.toOrderItemResponseDTOs(orderItems);

    logger.info("Reservation order confirmed after customer arrival", {
      orderId: confirmedOrder.id,
      reservationId: confirmedOrder.reservationId,
      confirmedByStaffId,
    });

    return response;
  }

  // ===============================================
  // PHASE 2: POST-PAYMENT ORDER CONFIRMATION (NEW handle)
  // ===============================================

  async confirmOrderPayment(
    orderId: number,
    paymentId: number
  ): Promise<OrderResponseDTO> {
    let confirmedOrder: any;
    let orderItems: any[];
    let shouldEmitOrderCreated = false;
    let orderEventPayload: any = null;

    const transactionResult = await this.databaseService.transaction(
      async (tx) => {
        const order = await this.orderRepository.findById(orderId, tx);
        if (!order) throw new NotFoundError("Order", orderId);

        const items = await this.orderItemRepository.findByOrderId(orderId, tx);
        if (items.length === 0) {
          throw new BusinessLogicError("Order has no items");
        }

        // Handle reservation orders differently
        if (order.source === "RESERVATION") {
          // Cancel scheduled job
          await getStockReserveWorker().cancelScheduledRelease(orderId);

          // For reservation orders: payment success → PENDING_ARRIVAL (wait for customer)
          const updated = await this.orderRepository.updateStatus(
            orderId,
            "PENDING_ARRIVAL",
            tx
          );

          await this.orderItemRepository.batchUpdateStatus(
            items.map((item) => item.id),
            "PENDING_ARRIVAL",
            undefined,
            tx
          );

          logger.info(
            "Reservation order payment confirmed - awaiting customer arrival",
            {
              orderId: updated.id,
              reservationId: updated.reservationId,
              paymentId,
            }
          );

          const response = OrderMapper.toOrderResponseDTO(updated);
          response.orderItems = OrderMapper.toOrderItemResponseDTOs(items);
          return {
            order: response,
            items: [],
            shouldEmitEvent: false,
            orderEventPayload: null,
          };
        }

        // QR_SCAN & WALK_IN orders
        await this.stockReserveService.convertReserveToDeduct(
          orderId,
          items.map((item) => ({ id: item.id, menuItemId: item.menuItemId }))
        );

        // Cancel scheduled release job
        await getStockReserveWorker().cancelScheduledRelease(orderId);

        // Update order status
        const updated = await this.orderRepository.updateStatus(
          orderId,
          "PREPARING",
          tx
        );

        await this.orderItemRepository.batchUpdateStatus(
          items.map((item) => item.id),
          "PREPARING",
          undefined,
          tx
        );

        const menuItemIds = items.map((item) => item.menuItemId);
        const menuItems = await this.menuService.getMenuItemsBasicInfo(
          menuItemIds
        );

        let tableLabels: string[] = [];
        if (order.orderTables && order.orderTables.length > 0) {
          tableLabels = order.orderTables
            .map((ot: any) => ot.table?.label)
            .filter(Boolean);
        }

        const orderItemsForEvent = items.map((item) => {
          const menuItem = menuItems.find((m) => m.id === item.menuItemId);
          return {
            orderItemId: item.id,
            menuItemId: item.menuItemId,
            menuItemName: menuItem?.name || "Unknown Item",
            qty: item.qty,
            notes: item.note || undefined,
            estimatedMinutes: menuItem?.estimatedPrepMinutes || 15,
            ingredients:
              menuItem?.ingredients.map((ing) => ({
                ingredientId: ing.id,
                ingredientName: ing.name,
                qty: ing.qty * item.qty,
                unit: ing.unit,
              })) || [],
          };
        });

        return {
          order: updated,
          items: items,
          shouldEmitEvent: true,
          orderEventPayload: {
            orderItems: orderItemsForEvent,
            tableLabels,
            customerName: order.customerName,
            notes: order.notes,
            guestSessionId: order.guestSessionId, // NEW
          },
        };
      }
    );

    confirmedOrder = transactionResult.order;
    orderItems = transactionResult.items;
    shouldEmitOrderCreated = transactionResult.shouldEmitEvent;
    orderEventPayload = transactionResult.orderEventPayload;

    if (shouldEmitOrderCreated && orderEventPayload) {
      try {
        const tableIds =
          confirmedOrder.orderTables?.map((ot: any) => ot.tableId) || [];
        const orderCreatedEvent = new OrderCreatedEvent(
          confirmedOrder.id,
          confirmedOrder.source,
          tableIds.length > 0 ? tableIds : null,
          confirmedOrder.reservationId,
          Number(confirmedOrder.totalAmount),
          orderItems.length,
          confirmedOrder.createdByStaffId,
          orderEventPayload.orderItems,
          orderEventPayload.tableLabels,
          orderEventPayload.customerName,
          orderEventPayload.notes,
          new Date(),
          orderEventPayload.guestSessionId // NEW
        );

        await this.eventBus.publish(OrderCreatedEvent.name, orderCreatedEvent);
      } catch (eventError) {
        logger.error("Failed to emit OrderCreatedEvent", {
          orderId: confirmedOrder.id,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
      }
    }

    const response = OrderMapper.toOrderResponseDTO(confirmedOrder);
    response.orderItems = OrderMapper.toOrderItemResponseDTOs(orderItems);

    return response;
  }

  async handlePaymentFailure(
    orderId: number,
    reason?: string,
    paymentId?: number
  ): Promise<void> {
    let canceledOrder: any;
    let shouldEmitCanceled = false;

    const transactionResult = await this.databaseService.transaction(
      async (tx) => {
        const order = await this.orderRepository.findById(orderId, tx);
        if (!order) throw new NotFoundError("Order", orderId);

        // NEW: Release reserves
        await this.stockReserveService.releaseReserveForOrder(
          orderId,
          "PAYMENT_FAILED"
        );

        // Cancel scheduled job
        await getStockReserveWorker().cancelScheduledRelease(orderId);

        // Get order items before updating status
        const orderItems = await this.orderItemRepository.findByOrderId(
          orderId,
          tx
        );

        const updatedOrder = await this.orderRepository.updateStatus(
          orderId,
          "CANCELED",
          tx
        );

        // Update all order items to CANCELED status
        if (orderItems.length > 0) {
          await this.orderItemRepository.batchUpdateStatus(
            orderItems.map((item) => item.id),
            "CANCELED",
            undefined,
            tx
          );
        }

        return {
          order: updatedOrder,
          shouldEmitCanceled: true,
        };
      }
    );

    canceledOrder = transactionResult.order;
    shouldEmitCanceled = transactionResult.shouldEmitCanceled;

    if (shouldEmitCanceled) {
      try {
        const tableIds =
          canceledOrder.orderTables?.map((ot: any) => ot.tableId) || [];

        const canceledEvent = new OrderCanceledEvent(
          canceledOrder.id,
          tableIds,
          canceledOrder.source,
          `Payment failure: ${reason}`,
          null
        );

        await this.eventBus.publish(OrderCanceledEvent.name, canceledEvent);

        logger.info("Order payment failed and canceled", {
          orderId: canceledOrder.id,
          paymentId,
          reason,
        });
      } catch (eventError) {
        logger.error("Failed to emit OrderCanceledEvent", {
          orderId: canceledOrder.id,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
      }
    }
  }

  // ===============================================
  // TRACKING ORDER
  // ===============================================

  async getOrderForTracking(
    orderId: number,
    sessionId: string
  ): Promise<OrderResponseDTO> {
    const order = await this.orderRepository.findById(orderId);
    if (!order) throw new NotFoundError("Order", orderId);

    const session = await this.guestSessionRepository.findById(sessionId);
    if (!session) throw new ValidationError("Session not valid or expired");

    if (order.guestSessionId !== session.id) {
      throw new AuthorizationError(
        "This order is not linked to any guest session"
      );
    }

    const orderItems = await this.orderItemRepository.findByOrderId(orderId);

    const response = OrderMapper.toOrderResponseDTO(order);
    response.orderItems = OrderMapper.toOrderItemResponseDTOs(orderItems);

    return response;
  }

  // ===============================================
  // STANDARD ORDER MANAGEMENT
  // ===============================================

  async getOrderById(orderId: number): Promise<OrderResponseDTO> {
    const order = await this.orderRepository.findById(orderId);
    if (!order) throw new NotFoundError("Order", orderId);

    const orderItems = await this.orderItemRepository.findByOrderId(orderId);

    const response = OrderMapper.toOrderResponseDTO(order);
    response.orderItems = OrderMapper.toOrderItemResponseDTOs(orderItems);

    return response;
  }

  async cancelOrder(
    orderId: number,
    canceledByStaffId?: number,
    reason?: string,
    cancelationSource: "STAFF" | "SYSTEM" | "CUSTOMER" = "STAFF"
  ): Promise<OrderResponseDTO> {
    let canceledOrder: any;
    let orderItems: any[];
    let shouldEmitCanceled = false;

    // Step 1: Atomic transaction (NO EVENTS inside)
    const transactionResult = await this.databaseService.transaction(
      async (tx) => {
        const order = await this.orderRepository.findById(orderId, tx);
        if (!order) throw new NotFoundError("Order", orderId);

        // Validation: Check if order can be canceled based on current status
        if (order.status === "CANCELED") {
          throw new ValidationError("Order is already canceled");
        }

        if (order.status === "COMPLETED") {
          throw new ValidationError("Cannot cancel completed order");
        }

        // For reservation orders, special handling if already arrived
        if (
          order.source === "RESERVATION" &&
          order.status === "PENDING_ARRIVAL"
        ) {
          throw new ValidationError(
            "Cannot cancel reservation order after payment. Customer has not arrived yet."
          );
        }

        // Release reserved stock if present
        await this.stockReserveService.releaseReserveForOrder(
          orderId,
          "ORDER_CANCELED"
        );

        // Cancel scheduled release job if exists
        await getStockReserveWorker().cancelScheduledRelease(orderId);

        // Update order status to CANCELED
        const updatedOrder = await this.orderRepository.updateStatus(
          orderId,
          "CANCELED",
          tx
        );

        // Update all order items to CANCELED status
        const items = await this.orderItemRepository.findByOrderId(orderId, tx);
        if (items.length > 0) {
          await this.orderItemRepository.batchUpdateStatus(
            items.map((item) => item.id),
            "CANCELED",
            undefined,
            tx
          );
        }

        return {
          order: updatedOrder,
          items: items,
          shouldEmitCanceled: true,
        };
      }
    );

    // Step 2: Extract results from transaction
    canceledOrder = transactionResult.order;
    orderItems = transactionResult.items;
    shouldEmitCanceled = transactionResult.shouldEmitCanceled;

    // Step 3: Emit events OUTSIDE transaction (safe from rollback)
    if (shouldEmitCanceled) {
      try {
        const tableIds =
          canceledOrder.orderTables?.map((ot: any) => ot.tableId) || [];

        const canceledEvent = new OrderCanceledEvent(
          canceledOrder.id,
          tableIds,
          canceledOrder.source,
          reason || "Order canceled by staff",
          canceledByStaffId ?? null,
          cancelationSource === "STAFF" ? "MANUAL" : cancelationSource
        );

        await this.eventBus.publish(OrderCanceledEvent.name, canceledEvent);

        logger.info("OrderCanceledEvent emitted successfully", {
          orderId: canceledOrder.id,
          cancelationSource,
          reason,
          canceledByStaffId,
        });
      } catch (eventError) {
        logger.error("Failed to emit OrderCanceledEvent", {
          orderId: canceledOrder.id,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
      }
    }

    // Step 4: Build response
    const response = OrderMapper.toOrderResponseDTO(canceledOrder);
    response.orderItems = OrderMapper.toOrderItemResponseDTOs(orderItems);

    logger.info("Order canceled successfully", {
      orderId: canceledOrder.id,
      canceledByStaffId,
      reason,
      cancelationSource,
    });

    return response;
  }

  async getOrdersWithFilters(
    filters: OrderSearchFiltersDTO,
    page: number = 1,
    limit: number = 20
  ): Promise<OrderPaginationDTO<OrderResponseDTO>> {
    const result = await this.orderRepository.findWithFilters(
      filters,
      page,
      limit
    );

    const enhancedOrders = await Promise.all(
      result.data.map(async (order) => {
        const orderItems = await this.orderItemRepository.findByOrderId(
          order.id
        );
        const response = OrderMapper.toOrderResponseDTO(order);
        response.orderItems = OrderMapper.toOrderItemResponseDTOs(orderItems);
        return response;
      })
    );

    return OrderMapper.createPaginationResponse(
      enhancedOrders,
      result.total,
      page,
      limit
    );
  }

  async updateOrderStatus(
    data: UpdateOrderStatusDTO
  ): Promise<OrderResponseDTO> {
    let updatedOrder: any;
    let orderItems: any[];
    let previousStatus: string;
    let shouldEmitStatusChanged = false;
    let shouldEmitCanceled = false;

    // Step 1: Atomic transaction (NO EVENTS inside)
    const transactionResult = await this.databaseService.transaction(
      async (tx) => {
        const existingOrder = await this.orderRepository.findById(
          data.orderId,
          tx
        );
        if (!existingOrder) throw new NotFoundError("Order", data.orderId);

        const prevStatus = existingOrder.status;

        // Validate status transition
        this.validateStatusTransition(prevStatus, data.newStatus);

        const updated = await this.orderRepository.updateStatus(
          data.orderId,
          data.newStatus,
          tx
        );

        const items = await this.orderItemRepository.findByOrderId(
          data.orderId,
          tx
        );

        // NEW: Update order items status when order status changes
        if (items.length > 0) {
          let itemStatus: OrderItemStatus;

          if (data.newStatus === "CANCELED") {
            itemStatus = "CANCELED";
          } else if (data.newStatus === "PENDING") {
            itemStatus = "PENDING";
          } else if (data.newStatus === "PREPARING") {
            itemStatus = "PREPARING";
          } else if (data.newStatus === "READY") {
            itemStatus = "READY";
          } else if (data.newStatus === "SERVED") {
            itemStatus = "SERVED";
          } else if (data.newStatus === "COMPLETED") {
            itemStatus = "COMPLETED";
          } else {
            itemStatus = items[0].status;
          }

          const itemsNeedingUpdate = items.filter(
            (item) => item.status !== itemStatus
          );

          if (itemsNeedingUpdate.length > 0) {
            await this.orderItemRepository.batchUpdateStatus(
              itemsNeedingUpdate.map((item) => item.id),
              itemStatus,
              data.updatedByStaffId,
              tx
            );
          } else {
            // ⭐ ADD: Log no update needed
            logger.info("⏭️ NO ITEMS NEED UPDATE", {
              orderId: data.orderId,
              allItemsAlreadyHaveStatus: itemStatus,
            });
          }
        } else {
          // ADD: Log no items found
          logger.warn("⚠️ NO ORDER ITEMS FOUND", {
            orderId: data.orderId,
          });
        }

        if (data.newStatus === "CANCELED") {
          await this.handleActiveOrderCancellation(updated, items, tx);
        }

        return {
          order: updated,
          items: items,
          previousStatus: prevStatus,
          shouldEmitStatusChanged: prevStatus !== data.newStatus,
          shouldEmitCanceled: data.newStatus === "CANCELED",
          guestSessionId: updated.guestSessionId,
        };
      }
    );

    // Step 2: Extract results from transaction
    updatedOrder = transactionResult.order;
    orderItems = transactionResult.items;
    previousStatus = transactionResult.previousStatus;
    shouldEmitStatusChanged = transactionResult.shouldEmitStatusChanged;
    shouldEmitCanceled = transactionResult.shouldEmitCanceled;

    // Step 3: Emit events OUTSIDE transaction (safe from rollback)
    if (shouldEmitStatusChanged) {
      try {
        const tableIds =
          updatedOrder.orderTables?.map((ot: any) => ot.tableId) || [];

        const statusChangedEvent = new OrderStatusChangedEvent(
          updatedOrder.id,
          previousStatus,
          updatedOrder.status,
          tableIds,
          updatedOrder.source,
          data.updatedByStaffId,
          new Date(),
          transactionResult.guestSessionId
        );

        await this.eventBus.publish(
          OrderStatusChangedEvent.name,
          statusChangedEvent
        );

        logger.info("OrderStatusChangedEvent emitted successfully", {
          orderId: updatedOrder.id,
          previousStatus,
          newStatus: updatedOrder.status,
          guestSessionId: transactionResult.guestSessionId,
        });
      } catch (eventError) {
        logger.error("Failed to emit OrderStatusChangedEvent", {
          orderId: updatedOrder.id,
          previousStatus,
          newStatus: updatedOrder.status,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
      }
    }

    if (shouldEmitCanceled) {
      try {
        const tableIds =
          updatedOrder.orderTables?.map((ot: any) => ot.tableId) || [];

        const canceledEvent = new OrderCanceledEvent(
          updatedOrder.id,
          tableIds,
          updatedOrder.source,
          "Order status changed to canceled",
          data.updatedByStaffId,
          data.cancelationSource ?? "SYSTEM",
          new Date(),
          transactionResult.guestSessionId
        );

        await this.eventBus.publish(OrderCanceledEvent.name, canceledEvent);

        logger.info("OrderCanceledEvent emitted successfully", {
          orderId: updatedOrder.id,
          tableIds: tableIds,
          guestSessionId: transactionResult.guestSessionId,
        });
      } catch (eventError) {
        logger.error("Failed to emit OrderCanceledEvent", {
          orderId: updatedOrder.id,
          error:
            eventError instanceof Error
              ? eventError.message
              : String(eventError),
        });
      }
    }

    // Step 4: Build response
    const response = OrderMapper.toOrderResponseDTO(updatedOrder);
    response.orderItems = OrderMapper.toOrderItemResponseDTOs(orderItems);

    return response;
  }

  // ===============================================
  // PRIVATE HELPER METHODS
  // ===============================================

  private async prepareOrderCalculation(
    orderItems: Array<{ menuItemId: number; qty: number; note?: string }>
  ): Promise<{
    itemsWithPrices: Array<{
      menuItemId: number;
      qty: number;
      unitPrice: number;
      totalPrice: number;
      note?: string;
    }>;
    totalAmount: number;
  }> {
    const menuItemIds = orderItems.map((item) => item.menuItemId);
    const menuDetails = await this.menuService.getMenuItemsBasicInfo(
      menuItemIds
    );

    const itemsWithPrices = orderItems.map((orderItem) => {
      const menuDetail = menuDetails.find((m) => m.id === orderItem.menuItemId);
      if (!menuDetail)
        throw new NotFoundError("Menu Item", orderItem.menuItemId);

      const unitPrice = parseFloat(menuDetail.price);
      const totalPrice = unitPrice * orderItem.qty;

      return {
        menuItemId: orderItem.menuItemId,
        qty: orderItem.qty,
        unitPrice,
        totalPrice,
        note: orderItem.note,
      };
    });

    const totalAmount = itemsWithPrices.reduce(
      (sum, item) => sum + item.totalPrice,
      0
    );

    return { itemsWithPrices, totalAmount };
  }

  private async calculateIngredientRequirements(orderItems: any[]): Promise<
    Array<{
      ingredientId: number;
      ingredientName: string;
      totalRequired: number;
      unit: string;
    }>
  > {
    const menuItemIds = orderItems.map((item) => item.menuItemId);
    const ingredientRequirements =
      await this.menuService.getMenuItemIngredientRequirements(menuItemIds);

    const aggregatedRequirements = new Map<
      number,
      { ingredientName: string; totalRequired: number; unit: string }
    >();

    ingredientRequirements.forEach((itemReq) => {
      const orderItem = orderItems.find(
        (oi) => oi.menuItemId === itemReq.itemId
      );
      if (!orderItem) return;

      itemReq.ingredientRequirements.forEach((ingReq) => {
        const totalNeeded = ingReq.requiredQuantity * orderItem.qty;

        if (aggregatedRequirements.has(ingReq.ingredientId)) {
          const existing = aggregatedRequirements.get(ingReq.ingredientId)!;
          existing.totalRequired += totalNeeded;
        } else {
          aggregatedRequirements.set(ingReq.ingredientId, {
            ingredientName: ingReq.name,
            totalRequired: totalNeeded,
            unit: ingReq.unit,
          });
        }
      });
    });

    return Array.from(aggregatedRequirements.entries()).map(
      ([ingredientId, req]) => ({
        ingredientId,
        ingredientName: req.ingredientName,
        totalRequired: Number(req.totalRequired.toFixed(4)),
        unit: req.unit,
      })
    );
  }

  private async handleActiveOrderCancellation(
    order: any,
    orderItems: any[],
    tx?: any
  ): Promise<void> {
    // Release reserves
    await this.stockReserveService.releaseReserveForOrder(
      order.id,
      "ORDER_CANCELED"
    );
  }

  private generatePaymentReference(
    orderId: number,
    source: "QR_SCAN" | "RESERVATION" | "WALK_IN"
  ): string {
    const timestamp = Date.now();
    const prefixMap = {
      QR_SCAN: "QR",
      RESERVATION: "RV",
      WALK_IN: "WI",
    };
    const prefix = prefixMap[source];
    return `${prefix}-${orderId}-${timestamp}`;
  }

  private validateStatusTransition(
    currentStatus: string,
    newStatus: string
  ): void {
    const validTransitions: Record<string, string[]> = {
      PENDING: ["PREPARING", "CANCELED"],
      PREPARING: ["READY", "CANCELED"],
      READY: ["SERVED", "CANCELED"],
      SERVED: ["COMPLETED"],
      COMPLETED: [],
      CANCELED: [],
    };

    const allowedNextStatuses = validTransitions[currentStatus] || [];

    if (!allowedNextStatuses.includes(newStatus)) {
      throw new BusinessLogicError(
        `Invalid status transition from ${currentStatus} to ${newStatus}`
      );
    }
  }
}
