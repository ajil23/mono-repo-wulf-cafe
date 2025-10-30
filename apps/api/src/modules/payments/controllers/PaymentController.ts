import { inject, injectable } from "tsyringe";
import { PaymentService } from "../services/PaymentService";
import { NextFunction, Request, Response } from "express";
import {
  CashPaymentDTO,
  QRISPaymentDTO,
  GatewayPaymentDTO,
  PaymentCallbackDTO,
  PaymentSearchFiltersDTO,
} from "../dtos/PaymentDTOs";
import logger from "../../../common/utils/logger";

@injectable()
export class PaymentController {
  constructor(@inject(PaymentService) private paymentService: PaymentService) {}

  // ===============================================
  // CASH PAYMENT PROCESSING
  // ===============================================

  /**
   * Process cash payment
   * POST /payments/cash
   */
  async processCashPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const data: CashPaymentDTO = req.body;

      if (!data.cashierStaffId && req.staff?.id) {
        data.cashierStaffId = req.staff.id;
      }

      const result = await this.paymentService.processCashPayment(data);
      logger.info("Cash payment processed successfully", {
        paymentId: result.id,
        orderId: result.orderId,
        amount: result.amount,
      });

      return res.status(201).json({
        message: "Cash payment processed successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // QRIS PAYMENT INITIATION
  // ===============================================

  /**
   * Initiate QRIS payment
   * POST /payment/qris
   */
  async initiateQRISPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const data: QRISPaymentDTO = req.body;

      const result = await this.paymentService.initiateQRISPayment(data);
      logger.info("QRIS payment initiated successfully", {
        paymentId: result.id,
        orderId: data.orderId,
        amount: data.amount,
      });

      return res.status(201).json({
        message: "QRIS payment initiated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // GATEWAY PAYMENT INITIATION
  // ===============================================

  /**
   * Initiate gateway payment
   * POST /payment/gateway
   */
  async initiateGatewayPayment(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const data: GatewayPaymentDTO = req.body;

      const result = await this.paymentService.initiateGatewayPayment(data);
      logger.info("Gateway payment initiated successfully", {
        paymentId: result.id,
        orderId: data.orderId,
        amount: data.amount,
      });

      return res.status(201).json({
        message: "Gateway payment initiated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // XENDIT CALLBACK HANDLING
  // ===============================================

  /**
   * Handle Xendit callback
   * POST /payment/xendit/callback
   */
  async handleXenditCallback(req: Request, res: Response, next: NextFunction) {
    try {
      const callbackData: PaymentCallbackDTO = {
        gatewayRef: req.body.external_id,
        rawData: req.body,
      };

      const result = await this.paymentService.handleXenditCallback(
        callbackData
      );
      logger.info("Xendit callback processed successfully", {
        paymentId: result.id,
        gatewayRef: result.gatewayRef,
        status: result.status,
      });

      return res.status(200).json({
        message: "Callback processed successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // PAYMENT QUERYING
  // ===============================================

  /**
   * Get payment by ID
   * GET /payment/:id
   */
  async getPaymentById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const paymentId = parseInt(id, 10);

      if (isNaN(paymentId)) {
        return res.status(400).json({ message: "Invalid payment ID" });
      }

      const result = await this.paymentService.getPaymentById(paymentId);
      logger.info("Payment retrieved successfully", { paymentId });

      return res.status(200).json({
        message: "Payment retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get payments by order ID
   * GET /payment/order/:orderId
   */
  async getPaymentsByOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const { orderId } = req.params;
      const orderPaymentId = parseInt(orderId, 10);

      if (isNaN(orderPaymentId)) {
        return res.status(400).json({ message: "Invalid order ID" });
      }

      const result = await this.paymentService.getPaymentsByOrder(
        orderPaymentId
      );
      logger.info("Payments for order retrieved successfully", { orderId });

      return res.status(200).json({
        message: "Payments retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get payments with filters
   * GET /payment
   */
  async getPaymentsWithFilters(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const filters: PaymentSearchFiltersDTO = req.query as any;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;

      const result = await this.paymentService.getPaymentsWithFilters(
        filters,
        page,
        limit
      );
      logger.info("Payments retrieved with filters", {
        filters,
        page,
        limit,
        total: result.total,
      });

      return res.status(200).json({
        message: "Payments retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}
