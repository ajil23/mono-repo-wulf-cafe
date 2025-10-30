import { inject, injectable } from "tsyringe";
import { Queue } from "bullmq";
import RedisService from "../../../config/redis";
import logger from "../logger";

@injectable()
export class EventBus {
  private queues: Map<string, Queue> = new Map();
  private static instance: EventBus;

  private defaultJobOptions = {
    removeOnComplete: 100,
    removeOnFail: 50,
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000,
    },
  };

  private static redisServiceInstance: RedisService;

  // Mapping event -> ke banyak queue
  private eventQueueMap: Record<string, string[]> = {
    // Order events dikirim ke banyak modul
    OrderCreatedEvent: [
      "kitchen-events",
      "menu-events",
      "table-events",
      "inventory-events",
      "order-events",
      "reservation-events",
    ],
    OrderStatusChangedEvent: [
      "kitchen-events",
      "menu-events",
      "table-events",
      "order-events",
      "reservation-events",
    ],
    OrderCanceledEvent: [
      "kitchen-events",
      "menu-events",
      "table-events",
      "inventory-events",
      "payment-events",
      "order-events",
      "reservation-events",
    ],

    // Payment events
    PaymentCompletedEvent: [
      "payment-events",
      "order-events",
      "reservation-events",
      "inventory-events",
    ],
    PaymentFailedEvent: [
      "payment-events",
      "order-events",
      "reservation-events",
    ],
    PaymentInitiatedEvent: ["payment-events"],
    PaymentRefundedEvent: ["payment-events"],

    // Kitchen events
    KitchenTicketCreatedEvent: ["kitchen-events"],
    OrderItemMarkedReadyEvent: ["kitchen-events", "order-events"],
    OrderReadyForServingEvent: ["kitchen-events"],
    OrderAutoServedEvent: ["kitchen-events", "order-events"],

    // Table events
    TableStatusChangedEvent: ["table-events", "reservation-events"],
    TablesBatchStatusUpdatedEvent: ["table-events", "order-events"],
    QRCodeScannedEvent: ["table-events"],
    TablesCleanupCompletedEvent: [
      "table-events",
      "order-events",
      "reservation-events",
    ],

    // Inventory events
    StockTransactionCreatedEvent: [
      "inventory-events",
      "menu-events",
      "order-events",
    ],
    LowStockDetectedEvent: ["inventory-events"],

    // Menu events
    MenuIngredientsChangedEvent: ["menu-events"],

    // Stock Reserve Events
    StockReservedEvent: ["inventory-events"],
    StockReserveFailedEvent: ["inventory-events"],
    StockReserveConvertedEvent: ["inventory-events"],
    StockReserveReleasedEvent: ["inventory-events", "order-events"],

    // Reservation events
    ReservationCreatedEvent: ["reservation-events"],
    ReservationConfirmedEvent: ["reservation-events"],
    ReservationArrivedEvent: ["reservation-events"],
    ReservationCanceledEvent: ["reservation-events"],
    ReservationModifiedEvent: ["reservation-events"],
    ReservationExpiredEvent: ["reservation-events"],
    ReservationTableAssignedEvent: ["reservation-events"],
    ReservationTableReleasedEvent: ["reservation-events"],
  };

  constructor(@inject(RedisService) private redisService: RedisService) {
    console.log("EventBus constructor called BullMQ ");

    EventBus.redisServiceInstance = redisService;

    if (EventBus.instance) {
      console.log("Returning existing EventBus instance");
      return EventBus.instance;
    }

    EventBus.instance = this;
    console.log("New EventBus instance created with BullMQ");
  }

  static getInstance(): EventBus {
    if (!EventBus.instance) {
      throw new Error(
        "EventBus instance not initialized. Please create an instance first with RedisService."
      );
    }
    return EventBus.instance;
  }

  // ===============================================
  // PUBLISH
  // ===============================================
  async publish<T>(eventName: string, event: T, options?: any): Promise<void> {
    console.log(`[EventBus] Publishing event: ${eventName} to BullMQ`);
    console.log(`[EventBus] Event data:`, JSON.stringify(event, null, 2));

    try {
      if (!this.isRedisConnected()) {
        console.error(
          `[EventBus] Redis not connected, cannot publish ${eventName}`
        );
        logger.error(`Cannot publish event - Redis disconnected: ${eventName}`);
        return;
      }

      const queueNames = this.getQueuesForEvent(eventName);
      if (queueNames.length === 0) {
        console.warn(`[EventBus] No queues configured for event: ${eventName}`);
        return;
      }

      const jobOptions = {
        ...this.defaultJobOptions,
        ...options,
      };

      for (const queueName of queueNames) {
        const queue = this.getOrCreateQueue(queueName);
        await queue.add(eventName, event, jobOptions);
        const keys =
          event && typeof event === "object"
            ? Object.keys(event as Record<string, unknown>)
            : [];

        logger.info(`[EventBus] Published event`, {
          eventName,
          queueName,
          eventKeys: keys.length > 0 ? keys : ["primitive"],
          jobOptions,
        });
      }
    } catch (error) {
      console.error(`[EventBus] Failed to publish ${eventName}:`, error);
      logger.error(`Failed to publish event: ${eventName}`, {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  // ===============================================
  // DELAYED PUBLISH
  // ===============================================
  async publishDelayed<T>(
    eventName: string,
    event: T,
    delayMs: number
  ): Promise<void> {
    await this.publish(eventName, event, { delay: delayMs });

    console.log(
      `[EventBus] Scheduled delayed event: ${eventName} (${delayMs}ms delay)`
    );
  }

  // ===============================================
  // PRIVATE HELPERS
  // ===============================================
  private isRedisConnected(): boolean {
    try {
      const redisClient = this.redisService.getRedisClient();
      return redisClient && redisClient.status === "ready";
    } catch (error) {
      return false;
    }
  }

  private getQueuesForEvent(eventName: string): string[] {
    return this.eventQueueMap[eventName] || [];
  }

  private getOrCreateQueue(queueName: string): Queue {
    if (this.queues.has(queueName)) {
      return this.queues.get(queueName)!;
    }

    const redisClient = this.redisService.getRedisClient();

    const bullmqRedisOptions = {
      host: redisClient.options.host,
      port: redisClient.options.port,
      username: redisClient.options.username,
      password: redisClient.options.password,
      maxRetriesPerRequest: null,
      retryDelayOnFailover: 100,
      enableReadyCheck: false,
      lazyConnect: true,
    };

    const queue = new Queue(queueName, {
      connection: bullmqRedisOptions,
      defaultJobOptions: this.defaultJobOptions,
    });

    this.queues.set(queueName, queue);
    console.log(`[EventBus] Created BullMQ queue: ${queueName}`);

    return queue;
  }

  // ===============================================
  // GRACEFUL SHUTDOWN
  // ===============================================

  async close(): Promise<void> {
    console.log("[EventBus] Shutting down BullMQ queues...");

    if (this.queues.size === 0) {
      console.log("[EventBus] No BullMQ queues to close");
      return;
    }

    const closePromises = Array.from(this.queues.values()).map((q) =>
      q.close()
    );
    await Promise.all(closePromises);

    this.queues.clear();
    console.log("[EventBus] BullMQ queues closed successfully");
  }
}
