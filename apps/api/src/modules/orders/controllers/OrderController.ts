import { inject, injectable } from "tsyringe";
import { OrderService } from "../services/OrderService";
import { NextFunction, Request, Response } from "express";
import {
  CreateOrderFromQRDTO,
  CreateOrderFromReservationDTO,
  UpdateOrderStatusDTO,
  OrderSearchFiltersDTO,
  CreateWalkInOrderDTO,
} from "../dtos/OrderDTOs";
import logger from "../../../common/utils/logger";

@injectable()
export class OrderController {
  constructor(@inject(OrderService) private orderService: OrderService) {}

  // ===============================================
  // ORDER CREATION ENDPOINTS
  // ===============================================

  /**
   * Create a pending order from QR scan
   * POST /orders/qr
   */
  async createPendingOrderFromQR(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const data: CreateOrderFromQRDTO = req.body;

      if (!data.createdByStaffId && req.staff?.id) {
        data.createdByStaffId = req.staff.id;
      }

      const result = await this.orderService.createPendingOrderFromQR(data);

      logger.info("Pending order created from QR scan", {
        orderId: result.order.id,
        tableIds: data.tableIds,
      });

      return res.status(201).json({
        message: "Pending order created successfully. Proceed to payment.",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create a pending order from QR scan
   * POST /orders/walkin
   */
  async createPendingOrderFromWalkIn(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const data: CreateWalkInOrderDTO = req.body;

      if (!data.createdByStaffId && req.staff?.id) {
        data.createdByStaffId = req.staff.id;
      }

      const result = await this.orderService.createWalkInOrder(data);

      logger.info("Walk-in order created successfully", {
        orderId: result.order.id,
        tableIds: data.tableIds,
      });

      return res.status(201).json({
        message: "Walk-in order created successfully. Proceed to payment.",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Create a pending order from reservation
   * POST /orders/reservation
   */
  async createPendingOrderFromReservation(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const data: CreateOrderFromReservationDTO = req.body;

      if (!data.createdByStaffId && req.staff?.id) {
        data.createdByStaffId = req.staff.id;
      }

      const result = await this.orderService.createPendingOrderFromReservation(
        data
      );
      logger.info("Pending reservation order created", {
        orderId: result.order.id,
        reservationId: data.reservationId,
      });

      return res.status(201).json({
        message:
          "Pending reservation order created successfully. Proceed to payment.",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Confirm order payment
   * POST /orders/:orderId/confirm-payment
   */
  async confirmOrderPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const { orderId } = req.params;
      const { paymentId } = req.body;

      const result = await this.orderService.confirmOrderPayment(
        Number(orderId),
        paymentId
      );
      logger.info("Order payment confirmed and activated", {
        orderId,
        paymentId,
      });

      return res.status(200).json({
        message: "Order payment confirmed and activated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handle payment failure
   * POST /orders/:orderId/payment-failed
   */
  async handlePaymentFailure(req: Request, res: Response, next: NextFunction) {
    try {
      const { orderId } = req.params;
      const { paymentId, reason } = req.body;

      await this.orderService.handlePaymentFailure(
        Number(orderId),
        paymentId,
        reason
      );
      logger.info("Order canceled due to payment failure", {
        orderId,
        paymentId,
        reason,
      });

      return res.status(200).json({
        message: "Order canceled due to payment failure",
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // ORDER CUSTOMER FACING ENDPOINTS
  // ===============================================

  /**
   * Get order for tracking
   * GET /tracking/:id
   */
  async getOrderForTracking(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const sessionId = req.session?.id!;
      const result = await this.orderService.getOrderForTracking(
        Number(id),
        sessionId
      );

      logger.info("Order details retrieved", { orderId: id });

      return res.status(200).json({
        message: "Order details retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // ORDER MANAGEMENT ENDPOINTS
  // ===============================================

  /**
   * Get order by ID
   * GET /orders/:id
   */
  async getOrderById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;

      const result = await this.orderService.getOrderById(Number(id));
      logger.info("Order details retrieved", { orderId: id });

      return res.status(200).json({
        message: "Order details retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get orders with filters
   * GET /orders
   */
  async getOrdersWithFilters(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = this.parseOrderFilter(req.query);

      const page = req.query.page ? Number(req.query.page) : 1;
      const limit = req.query.limit ? Number(req.query.limit) : 20;

      const result = await this.orderService.getOrdersWithFilters(
        filters,
        page,
        limit
      );
      logger.info("Orders retrieved with filters", {
        filters: Object.keys(filters),
        count: result.data.length,
      });

      return res.status(200).json({
        message: "Orders retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update order status
   * PATCH /orders/:id/status
   */
  async updateOrderStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const data: UpdateOrderStatusDTO = req.body;

      // Ensure order ID matches URL parameter
      data.orderId = Number(id);

      if (!data.updatedByStaffId && req.staff?.id) {
        data.updatedByStaffId = req.staff.id;
      }

      const result = await this.orderService.updateOrderStatus(data);
      logger.info("Order status updated", {
        orderId: id,
        newStatus: data.newStatus,
      });

      return res.status(200).json({
        message: "Order status updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Cancel order
   * DELETE /orders/:id
   */
  async cancelOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { reason, cancelationSource } = req.body;

      const result = await this.orderService.cancelOrder(
        Number(id),
        req.staff?.id,
        reason,
        cancelationSource
      );
      
      logger.info("Order canceled successfully", {
        orderId: id,
        canceledBy: req.staff?.id,
        reason,
        cancelationSource,
      });

      return res.status(200).json({
        message: "Order canceled successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // HELPER FILTER
  // ===============================================
  private parseOrderFilter(query: any): OrderSearchFiltersDTO {
    return {
      status: query.status as any,
      source: query.source as any,
      tableId: query.tableId ? Number(query.tableId) : undefined,
      dateFrom: query.dateFrom ? new Date(query.dateFrom as string) : undefined,
      dateTo: query.dateTo ? new Date(query.dateTo as string) : undefined,
      customerName: query.customerName as string,
      customerPhone: query.customerPhone as string,
      minAmount: query.minAmount ? Number(query.minAmount) : undefined,
      maxAmount: query.maxAmount ? Number(query.maxAmount) : undefined,
      createdByStaffId: query.createdByStaffId
        ? Number(query.createdByStaffId)
        : undefined,
    };
  }
}
