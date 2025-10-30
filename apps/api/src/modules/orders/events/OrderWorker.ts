import { Worker } from "bullmq";
import { container } from "tsyringe";
import { OrderEventListener } from "./listeners/OrderEventListener";
import {
  OrderCreatedEvent,
  OrderStatusChangedEvent,
  OrderCanceledEvent,
} from "./OrderEvents";
import { StockTransactionCreatedEvent } from "../../inventory/events/InventoryEvents";
import { StockReserveReleasedEvent } from "../../inventory/events/StockReserveEvent";
import {
  TablesBatchStatusUpdatedEvent,
  TablesCleanupCompletedEvent,
} from "../../tables/events/TableEvents";
import {
  PaymentCompletedEvent,
  PaymentFailedEvent,
} from "../../payments/events/PaymentEvents";
import {
  OrderAutoServedEvent,
  OrderItemMarkedReadyEvent,
} from "../../kitchen/events/KitchenEvents";
import RedisService from "../../../config/redis";
import logger from "../../../common/utils/logger";

export class OrderWorker {
  private orderWorker: Worker;
  private orderListener: OrderEventListener;

  constructor(redisService: RedisService) {
    this.orderListener = container.resolve(OrderEventListener);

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

    // Worker for order-specific events (produce & consume)
    this.orderWorker = new Worker(
      "order-events",
      async (job) => {
        await this.handleOrderEvent(job);
      },
      {
        connection,
        concurrency: 5,
      }
    );

    this.setupWorkerEventHandlers();
  }

  private async handleOrderEvent(job: any): Promise<void> {
    try {
      logger.info(`Order processing internal event: ${job.name}`, {
        jobId: job.id,
        eventName: job.name,
      });

      switch (job.name) {
        case StockTransactionCreatedEvent.name:
          await this.orderListener.handleStockTransactionCreated(job.data);
          break;

        case StockReserveReleasedEvent.name:
          await this.orderListener.handleStockReserveReleased(job.data);
          break;

        case TablesBatchStatusUpdatedEvent.name:
          await this.orderListener.handleTablesBatchStatusUpdated(job.data);
          break;

        case TablesCleanupCompletedEvent.name:
          await this.orderListener.handleTablesCleanupCompleted(job.data);
          break;

        case PaymentCompletedEvent.name:
          await this.orderListener.handlePaymentCompleted(job.data);
          break;

        case PaymentFailedEvent.name:
          await this.orderListener.handlePaymentFailed(job.data);
          break;

        case OrderItemMarkedReadyEvent.name:
          await this.orderListener.handleOrderItemMarkedReady(job.data);
          break;

        case OrderAutoServedEvent.name:
          await this.orderListener.handleOrderAutoServed(job.data);
          break;

        case OrderCreatedEvent.name:
          await this.orderListener.handleOrderCreated(job.data);
          break;

        case OrderStatusChangedEvent.name:
          await this.orderListener.handleOrderStatusChanged(job.data);
          break;

        case OrderCanceledEvent.name:
          await this.orderListener.handleOrderCanceled(job.data);
          break;

        default:
          logger.warn(`Order received unknown internal event: ${job.name}`);
      }
    } catch (error) {
      logger.error(`Order failed to process internal event: ${job.name}`, {
        jobId: job.id,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error; // BullMQ will retry
    }
  }

  private setupWorkerEventHandlers(): void {
    // Order worker events
    this.orderWorker.on("completed", (job) => {
      logger.debug(`Order completed internal job: ${job.name}`, {
        jobId: job.id,
      });
    });

    this.orderWorker.on("failed", (job, err) => {
      logger.error(`Order failed internal job: ${job?.name}`, {
        jobId: job?.id,
        error: err.message,
        attempts: job?.attemptsMade,
      });
    });

    logger.info("Order BullMQ workers initialized successfully");
  }

  async close(): Promise<void> {
    console.log("Shutting down order workers...");

    await this.orderWorker.close();

    console.log("Order workers shut down successfully");
  }
}
