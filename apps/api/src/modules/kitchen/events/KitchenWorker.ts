import { Worker } from "bullmq";
import { container } from "tsyringe";
import { KitchenEventListener } from "./listeners/KitchenEventListener";
import {
  OrderCreatedEvent,
  OrderStatusChangedEvent,
  OrderCanceledEvent,
} from "../../orders/events/OrderEvents";
import {
  KitchenTicketCreatedEvent,
  OrderItemMarkedReadyEvent,
  OrderReadyForServingEvent,
  OrderAutoServedEvent,
} from "./KitchenEvents";
import RedisService from "../../../config/redis";
import logger from "../../../common/utils/logger";

export class KitchenWorker {
  private kitchenWorker: Worker;
  private kitchenListener: KitchenEventListener;

  constructor(redisService: RedisService) {
    this.kitchenListener = container.resolve(KitchenEventListener);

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

    // Worker for kitchen-specific events (produce & consume)
    this.kitchenWorker = new Worker(
      "kitchen-events",
      async (job) => {
        await this.handleKitchenEvent(job);
      },
      {
        connection,
        concurrency: 5,
      }
    );

    this.setupWorkerEventHandlers();
  }

  private async handleKitchenEvent(job: any): Promise<void> {
    try {
      logger.info(`Kitchen processing internal event: ${job.name}`, {
        jobId: job.id,
        eventName: job.name,
      });

      switch (job.name) {
        case OrderCreatedEvent.name:
          await this.kitchenListener.handleOrderCreated(job.data);
          break;

        case OrderStatusChangedEvent.name:
          await this.kitchenListener.handleOrderStatusChanged(job.data);
          break;

        case OrderCanceledEvent.name:
          await this.kitchenListener.handleOrderCanceled(job.data);
          break;

        case KitchenTicketCreatedEvent.name:
          await this.kitchenListener.handleKitchenTicketCreated(job.data);
          break;

        case OrderItemMarkedReadyEvent.name:
          await this.kitchenListener.handleOrderItemMarkedReady(job.data);
          break;

        case OrderReadyForServingEvent.name:
          await this.kitchenListener.handleOrderReadyForServing(job.data);
          break;

        case OrderAutoServedEvent.name:
          await this.kitchenListener.handleOrderAutoServed(job.data);
          break;

        default:
          logger.warn(`Kitchen received unknown internal event: ${job.name}`);
      }
    } catch (error) {
      logger.error(`Kitchen failed to process internal event: ${job.name}`, {
        jobId: job.id,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error; // BullMQ will retry
    }
  }

  private setupWorkerEventHandlers(): void {
    // Kitchen worker events
    this.kitchenWorker.on("completed", (job) => {
      logger.debug(`Kitchen completed internal job: ${job.name}`, {
        jobId: job.id,
      });
    });

    this.kitchenWorker.on("failed", (job, err) => {
      logger.error(`Kitchen failed internal job: ${job?.name}`, {
        jobId: job?.id,
        error: err.message,
        attempts: job?.attemptsMade,
      });
    });

    logger.info("Kitchen BullMQ workers initialized successfully");
  }

  async close(): Promise<void> {
    console.log("Shutting down kitchen workers...");

    await this.kitchenWorker.close();

    console.log("Kitchen workers shut down successfully");
  }
}
