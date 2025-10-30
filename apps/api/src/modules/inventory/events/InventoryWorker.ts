import { Worker } from "bullmq";
import { container } from "tsyringe";
import { InventoryEventListener } from "./listeners/InventoryEventListener";
import {
  OrderCreatedEvent,
  OrderCanceledEvent,
} from "../../orders/events/OrderEvents";
import { PaymentCompletedEvent } from "../../payments/events/PaymentEvents";
import {
  LowStockDetectedEvent,
  StockTransactionCreatedEvent,
} from "./InventoryEvents";
import {
  StockReservedEvent,
  StockReserveFailedEvent,
  StockReserveConvertedEvent,
  StockReserveReleasedEvent,
} from "./StockReserveEvent";
import RedisService from "../../../config/redis";
import logger from "../../../common/utils/logger";

export class InventoryWorker {
  private inventoryWorker: Worker;
  private inventoryListener: InventoryEventListener;

  constructor(redisService: RedisService) {
    this.inventoryListener = container.resolve(InventoryEventListener);

    // BullMQ connection config
    const connection = {
      host: redisService.getRedisClient().options.host,
      port: redisService.getRedisClient().options.port,
      username: redisService.getRedisClient().options.username,
      password: redisService.getRedisClient().options.password,
      maxRetriesPerRequest: null,
      retryDelayOnFailover: 100,
      enableReadyCheck: false,
      lazyConnect: true,
    };

    // Worker for inventory-specific events (produce & consume)
    this.inventoryWorker = new Worker(
      "inventory-events",
      async (job) => {
        await this.handleInventoryEvent(job);
      },
      {
        connection,
        concurrency: 5,
      }
    );

    this.setupWorkerEventHandlers();
  }

  private async handleInventoryEvent(job: any): Promise<void> {
    try {
      logger.info(`Inventory processing internal event: ${job.name}`, {
        jobId: job.id,
        eventName: job.name,
      });

      switch (job.name) {
        case OrderCreatedEvent.name:
          await this.inventoryListener.handleOrderCreated(job.data);
          break;

        case OrderCanceledEvent.name:
          await this.inventoryListener.handleOrderCanceled(job.data);
          break;

        case PaymentCompletedEvent.name:
          await this.inventoryListener.handlePaymentCompleted(job.data);
          break;

        case StockReservedEvent.name:
          await this.inventoryListener.handleStockReserved(job.data);
          break;

        case StockReserveFailedEvent.name:
          await this.inventoryListener.handleStockReserveFailed(job.data);
          break;

        case StockReserveConvertedEvent.name:
          await this.inventoryListener.handleStockReserveConverted(job.data);
          break;

        case StockReserveReleasedEvent.name:
          await this.inventoryListener.handleStockReserveReleased(job.data);
          break;

        case StockTransactionCreatedEvent.name:
          await this.inventoryListener.handleStockTransactionCreated(job.data);
          break;

        case LowStockDetectedEvent.name:
          await this.inventoryListener.handleLowStockDetected(job.data);
          break;

        default:
          logger.warn(`Inventory received unknown internal event: ${job.name}`);
      }
    } catch (error) {
      logger.error(`Inventory failed to process internal event: ${job.name}`, {
        jobId: job.id,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error; // BullMQ will retry
    }
  }

  private setupWorkerEventHandlers(): void {
    // Inventory worker events
    this.inventoryWorker.on("completed", (job) => {
      logger.debug(`Inventory completed internal job: ${job.name}`, {
        jobId: job.id,
      });
    });

    this.inventoryWorker.on("failed", (job, err) => {
      logger.error(`Inventory failed internal job: ${job?.name}`, {
        jobId: job?.id,
        error: err.message,
        attempts: job?.attemptsMade,
      });
    });

    logger.info("Inventory BullMQ workers initialized successfully");
  }

  async close(): Promise<void> {
    console.log("Shutting down inventory workers...");

    await this.inventoryWorker.close();

    console.log("Inventory workers shut down successfully");
  }
}
