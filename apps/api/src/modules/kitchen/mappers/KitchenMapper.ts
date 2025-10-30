import {
  KitchenTicketDTO,
  KitchenOrderItemDTO,
  PrepTimeDTO,
  KitchenStatsDTO,
  KitchenTicketPaginationDTO,
  CreateKitchenTicketDTO,
  KitchenOrderItemIngredientDTO,
} from "../dtos/KitchenDTOs";
import { PrepTime } from "../../../../prisma/generated/prisma";

export class KitchenMapper {
  // ==================== KITCHEN TICKET MAPPING ====================

  static toKitchenTicketDTO(ticketData: any): KitchenTicketDTO {
    const snapshot =
      typeof ticketData.snapshotData === "string"
        ? JSON.parse(ticketData.snapshotData)
        : ticketData.snapshotData;

    return {
      id: ticketData.id,
      orderId: ticketData.orderId,
      tableLabels: ticketData.tableLabel,
      customerName: ticketData.customerName,
      orderItems: snapshot.orderItems.map((item: any) =>
        this.toKitchenOrderItemDTO(item)
      ),
      status: ticketData.status,
      createdAt: ticketData.createdAt,
      estimatedReadyAt: this.calculateEstimatedReadyTime(
        ticketData.createdAt,
        snapshot.orderItems
      ),
      notes: ticketData.notes,
    };
  }

  static toKitchenTicketDTOs(ticketsData: any[]): KitchenTicketDTO[] {
    return ticketsData.map((ticket) => this.toKitchenTicketDTO(ticket));
  }

  static toKitchenOrderItemDTO(itemData: any): KitchenOrderItemDTO {
    return {
      orderItemId: itemData.orderItemId,
      menuItemName: itemData.menuItemName,
      qty: itemData.qty,
      status: itemData.status,
      notes: itemData.notes,
      estimatedMinutes: itemData.estimatedMinutes,
      actualMinutes: itemData.actualMinutes,
      startedAt: itemData.startedAt ? new Date(itemData.startedAt) : undefined,
      completedAt: itemData.completedAt
        ? new Date(itemData.completedAt)
        : undefined,
      // ADDED: ingredients
      ingredients: itemData.ingredients || [],
    };
  }

  // ==================== CREATE TICKET MAPPING ====================

  static toCreateKitchenTicketDTO(orderData: {
    orderId: number;
    tableIds?: number[];
    tableLabels?: string[];
    customerName?: string;
    notes?: string;
    orderItems: Array<{
      orderItemId: number;
      menuItemId: number;
      menuItemName: string;
      qty: number;
      notes?: string;
      estimatedMinutes?: number;
    }>;
  }): CreateKitchenTicketDTO {
    return {
      orderId: orderData.orderId,
      tableIds: orderData.tableIds,
      tableLabels: orderData.tableLabels,
      customerName: orderData.customerName,
      notes: orderData.notes,
      orderItems: orderData.orderItems.map((item) => ({
        orderItemId: item.orderItemId,
        menuItemId: item.menuItemId,
        menuItemName: item.menuItemName,
        qty: item.qty,
        notes: item.notes,
        estimatedMinutes: item.estimatedMinutes || 15, // Use provided value or default to 15
      })),
    };
  }

  // ==================== PREP TIME MAPPING ====================

  static toPrepTimeDTO(prepTime: PrepTime): PrepTimeDTO {
    return {
      id: prepTime.id,
      orderItemId: prepTime.orderItemId,
      estimatedMinutes: prepTime.estimatedMinutes || undefined,
      actualMinutes: prepTime.actualMinutes || undefined,
      startedAt: prepTime.startedAt || undefined,
      completedAt: prepTime.completedAt || undefined,
    };
  }

  static toPrepTimeDTOs(prepTimes: PrepTime[]): PrepTimeDTO[] {
    return prepTimes.map((prepTime) => this.toPrepTimeDTO(prepTime));
  }

  // ==================== KITCHEN STATS MAPPING ====================

  static toKitchenStatsDTO(statsData: {
    averageTime: number;
    totalCompleted: number;
    onTimePercentage: number;
  }): KitchenStatsDTO {
    return {
      averageTime: Math.round(statsData.averageTime),
      totalCompleted: statsData.totalCompleted,
      onTimePercentage: Math.round(statsData.onTimePercentage * 100) / 100,
    };
  }

  // ==================== PAGINATION MAPPING ====================

  static createPaginationResponse<T>(
    data: T[],
    total: number,
    page: number,
    limit: number
  ): KitchenTicketPaginationDTO<T> {
    const totalPages = Math.ceil(total / limit);

    return {
      data,
      total,
      page,
      limit,
      totalPages,
    };
  }

  // ==================== EVENT TO DTO MAPPING ====================

  static fromOrderCreatedEvent(
    eventData: {
      orderId: number;
      source: string;
      tableIds?: number[];
      reservationId?: number | null;
      totalAmount: number;
      itemCount: number;
      createdAt: Date;
    },
    additionalData: {
      tableLabels?: string[];
      customerName?: string;
      notes?: string;
      orderItems: Array<{
        orderItemId: number;
        menuItemId: number;
        menuItemName: string;
        qty: number;
        notes?: string;
        estimatedMinutes?: number;
        ingredients?: Array<{
          ingredientId: number;
          ingredientName: string;
          qty: number;
          unit: string;
        }>;
      }>;
    }
  ): CreateKitchenTicketDTO {
    return {
      orderId: eventData.orderId,
      tableIds: eventData.tableIds ?? [],
      reservationId: eventData.reservationId ?? null,
      tableLabels: additionalData.tableLabels,
      customerName: additionalData.customerName,
      notes: additionalData.notes,
      orderItems: additionalData.orderItems.map((item) => ({
        orderItemId: item.orderItemId,
        menuItemId: item.menuItemId,
        menuItemName: item.menuItemName,
        qty: item.qty,
        notes: item.notes,
        estimatedMinutes: item.estimatedMinutes || 15,
        ingredients: item.ingredients || [],
      })),
    };
  }

  // ==================== VALIDATION HELPERS ====================

  static isValidTicketStatus(
    status: string
  ): status is "PREPARING" | "READY" | "SERVED" {
    return ["PREPARING", "READY", "SERVED"].includes(status);
  }

  static calculateEstimatedReadyTime(
    createdAt: Date,
    orderItems: Array<{ estimatedMinutes?: number }>
  ): Date | undefined {
    const maxEstimatedMinutes = Math.max(
      ...orderItems.map((item) => item.estimatedMinutes || 0)
    );

    if (maxEstimatedMinutes > 0) {
      const estimatedTime = new Date(createdAt);
      estimatedTime.setMinutes(
        estimatedTime.getMinutes() + maxEstimatedMinutes
      );
      return estimatedTime;
    }

    return undefined;
  }

  // ==================== SNAPSHOT BUILDER ====================

  static buildSnapshotData(
    orderItems: Array<{
      orderItemId: number;
      menuItemId: number;
      menuItemName: string;
      qty: number;
      notes?: string;
      estimatedMinutes?: number;
      ingredients?: KitchenOrderItemIngredientDTO[];
    }>
  ): { orderItems: any[] } {
    return {
      orderItems: orderItems.map((item) => ({
        orderItemId: item.orderItemId,
        menuItemId: item.menuItemId,
        menuItemName: item.menuItemName,
        qty: item.qty,
        status: "PREPARING",
        notes: item.notes,
        estimatedMinutes: item.estimatedMinutes || 15,
        startedAt: new Date().toISOString(),
        ingredients: item.ingredients || [],
      })),
    };
  }

  static parseSnapshotData(snapshotData: any): { orderItems: any[] } {
    if (typeof snapshotData === "object" && snapshotData !== null) {
      return snapshotData;
    }

    if (typeof snapshotData === "string") {
      return JSON.parse(snapshotData);
    }

    // Fallback untuk data kosong
    return { orderItems: [] };
  }

  static updateOrderItemInSnapshot(
    snapshot: { orderItems: any[] },
    orderItemId: number,
    updates: Partial<{
      status: string;
      completedAt: Date;
      actualMinutes: number;
    }>
  ): { orderItems: any[] } {
    const orderItems = [...snapshot.orderItems];
    const itemIndex = orderItems.findIndex(
      (item) => item.orderItemId === orderItemId
    );

    if (itemIndex === -1) {
      throw new Error(`Order item ${orderItemId} not found in snapshot`);
    }

    const existingItem = orderItems[itemIndex];

    // Only update fields that are explicitly provided
    // Preserve existing values for undefined fields
    orderItems[itemIndex] = {
      ...existingItem,

      // Update status if provided
      ...(updates.status !== undefined && { status: updates.status }),

      // Only update completedAt if explicitly provided (not undefined)
      ...(updates.completedAt !== undefined && {
        completedAt: updates.completedAt.toISOString(),
      }),

      // Only update actualMinutes if explicitly provided (not undefined)
      ...(updates.actualMinutes !== undefined && {
        actualMinutes: updates.actualMinutes,
      }),
    };

    return { orderItems };
  }
}
