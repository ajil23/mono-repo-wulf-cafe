import { injectable } from "tsyringe";
import logger from "../../../common/utils/logger";
import {
  XenditGatewayRequest,
  XenditGatewayResponse,
  XenditQRISRequest,
  XenditQRISResponse,
} from "../dtos/PaymentDTOs";
import { ValidationError, ExternalServiceError } from "../../../common/errors";

@injectable()
export class PaymentGatewayService {
  private readonly xenditApiUrl: string;
  private readonly xenditApiKey: string;

  constructor() {
    this.xenditApiUrl = process.env.XENDIT_API_URL || "https://api.xendit.co";
    this.xenditApiKey = process.env.XENDIT_API_KEY || "";

    if (!this.xenditApiKey) {
      logger.warn("Xendit API credentials not properly configured");
    }
  }

  // ===============================================
  // QRIS PAYMENT VIA XENDIT
  // ===============================================

  async createQRISPayment(
    request: XenditQRISRequest
  ): Promise<XenditQRISResponse> {
    if (request.amount <= 0) {
      throw new ValidationError("QRIS amount must be greater than 0");
    }

    const xenditRequest = {
      external_id: `qris-${Date.now()}`,
      type: "DYNAMIC",
      amount: request.amount,
      currency: "IDR",
    };

    logger.info("Creating Xendit QRIS payment", {
      amount: request.amount,
      customerEmail: request.customerEmail,
    });

    const response = await this.callXenditAPI(
      "/qr_codes",
      "POST",
      xenditRequest
    );

    if (!response.id) {
      throw new ExternalServiceError(
        "Xendit",
        `QRIS creation failed: ${response.message || "Unknown error"}`
      );
    }

    const result: XenditQRISResponse = {
      reference: response.external_id,
      qrisString: response.qr_string,
      expiresAt: new Date(response.expires_at),
      status: response.status,
    };

    logger.info("Xendit QRIS payment created successfully", {
      reference: result.reference,
      externalId: response.id,
    });

    return result;
  }

  async checkQRISStatus(
    reference: string
  ): Promise<{ status: string; paidAt?: Date; amount: number }> {
    const response = await this.callXenditAPI(`/qr_codes/${reference}`, "GET");

    return {
      status: response.status,
      paidAt: response.last_updated
        ? new Date(response.last_updated)
        : undefined,
      amount: response.amount,
    };
  }

  // ===============================================
  // GATEWAY PAYMENT VIA XENDIT - FORCED QRIS ONLY
  // ===============================================
  async createGatewayPayment(
    request: XenditGatewayRequest
  ): Promise<XenditGatewayResponse> {
    if (request.amount <= 0) {
      throw new ValidationError("Payment amount must be greater than 0");
    }

    // Build items array untuk Xendit invoice
    const xenditItems: Array<{
      name: string;
      quantity: number;
      price: number;
      category?: string;
    }> = [];

    // Add order items if provided
    if (request.items && Array.isArray(request.items)) {
      request.items.forEach((item) => {
        xenditItems.push({
          name: item.menuItemName || "Menu Item",
          quantity: item.qty,
          price: Number(item.unitPrice),
          category: "FOOD_AND_BEVERAGE",
        });
      });
    }

    // Add admin fee as separate line item
    if (request.adminFee && request.adminFee > 0) {
      xenditItems.push({
        name: "Biaya Admin (1%)",
        quantity: 1,
        price: request.adminFee,
        category: "FEE",
      });
    }

    const xenditRequest: any = {
      external_id: `WULF-CAFE-${Date.now()}`,
      amount: request.amount,
      currency: "IDR",
      customer: {
        email: request.customerEmail,
        mobile_number: request.customerPhone,
      },
      success_redirect_url: request.successUrl,
      failure_redirect_url: request.failureUrl,
      invoice_duration: 300, // 5 minutes (aligned with stock reserve expiry of 7 min)
      payment_methods: ["QRIS"], // FORCE QRIS ONLY
    };

    // Include items if available
    if (xenditItems.length > 0) {
      xenditRequest.items = xenditItems;

      logger.info("Creating Xendit invoice with items breakdown (QRIS ONLY)", {
        totalItems: xenditItems.length,
        totalAmount: request.amount,
        hasAdminFee: request.adminFee && request.adminFee > 0,
        paymentMethods: ["QRIS"],
      });
    }

    logger.info("Creating Xendit payment (QRIS ONLY)", {
      amount: request.amount,
      customerEmail: request.customerEmail,
      itemsCount: xenditItems.length,
      paymentMethods: ["QRIS"],
    });

    const response = await this.callXenditAPI(
      "/v2/invoices",
      "POST",
      xenditRequest
    );

    if (!response.id) {
      throw new ExternalServiceError(
        "Xendit",
        `Payment creation failed: ${response.message}`
      );
    }

    const result: XenditGatewayResponse = {
      id: response.id,
      reference: response.external_id,
      paymentUrl: response.invoice_url,
      expiresAt: new Date(response.expiry_date),
      status: response.status,
    };

    logger.info("Xendit payment (QRIS ONLY) created successfully", {
      id: result.id,
      reference: result.reference,
      paymentUrl: result.paymentUrl,
    });

    return result;
  }

  async checkGatewayStatus(
    reference: string
  ): Promise<{ status: string; paidAt?: Date; amount: number }> {
    const response = await this.callXenditAPI(
      `/v2/invoices/${reference}`,
      "GET"
    );

    if (!response.id) {
      throw new ExternalServiceError(
        "Xendit",
        `Failed to check payment status: ${response.message}`
      );
    }

    const invoice = response.data?.[0];
    if (!invoice?.id) {
      throw new ExternalServiceError(
        "Xendit",
        `Failed to check payment status: ${response.message}`
      );
    }

    return {
      status: response.status,
      paidAt: response.paid_at ? new Date(response.paid_at) : undefined,
      amount: response.amount,
    };
  }

  private async callXenditAPI(
    endpoint: string,
    method: "GET" | "POST" | "PUT" | "DELETE",
    data?: any
  ): Promise<any> {
    const url = `${this.xenditApiUrl}${endpoint}`;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Basic ${Buffer.from(this.xenditApiKey + ":").toString(
        "base64"
      )}`,
    };

    const config: RequestInit = {
      method,
      headers,
    };

    if (data && (method === "POST" || method === "PUT")) {
      config.body = JSON.stringify(data);
    }

    try {
      const response = await fetch(url, config);
      const responseData = await response.json();

      if (!response.ok) {
        logger.error("Xendit API error response", {
          status: response.status,
          statusText: response.statusText,
          data: responseData,
        });

        throw new ExternalServiceError(
          "Xendit",
          `API returned error: ${response.statusText} (${response.status})`
        );
      }

      return responseData;
    } catch (error) {
      logger.error("Xendit API request failed", {
        url,
        method,
        error: error instanceof Error ? error.message : String(error),
      });
      throw new ExternalServiceError(
        "Xendit",
        "Payment gateway communication failed"
      );
    }
  }
}
