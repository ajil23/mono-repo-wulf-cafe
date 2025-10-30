import { Worker } from "bullmq";
import { container } from "tsyringe";
import { MenuEventListener } from "./listeners/MenuEventListener";
import {
  OrderCreatedEvent,
  OrderStatusChangedEvent,
  OrderCanceledEvent,
} from "../../orders/events/OrderEvents";
import { MenuIngredientsChangedEvent } from "./MenuEvents";
import { StockTransactionCreatedEvent } from "../../inventory/events/InventoryEvents";
import RedisService from "./../../../config/redis";
import logger from "./../../../common/utils/logger";

export class MenuWorker {
  private menuWorker: Worker;
  private menuListener: MenuEventListener;

  constructor(redisService: RedisService) {
    this.menuListener = container.resolve(MenuEventListener);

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

    // Worker for menu-specific events (produce & consume)
    this.menuWorker = new Worker(
      "menu-events",
      async (job) => {
        await this.handleMenuEvent(job);
      },
      {
        connection,
        concurrency: 5,
      }
    );

    this.setupWorkerEventHandlers();
  }

  private async handleMenuEvent(job: any): Promise<void> {
    try {
      logger.info(`Menu processing internal event: ${job.name}`, {
        jobId: job.id,
        eventName: job.name,
      });

      switch (job.name) {
        case OrderCreatedEvent.name:
          await this.menuListener.handleOrderCreated(job.data);
          break;

        case OrderStatusChangedEvent.name:
          await this.menuListener.handleOrderStatusChanged(job.data);
          break;

        case OrderCanceledEvent.name:
          await this.menuListener.handleOrderCanceled(job.data);
          break;

        case StockTransactionCreatedEvent.name:
          await this.menuListener.handleStockTransactionCreated(job.data);
          break;

        case MenuIngredientsChangedEvent.name:
          await this.menuListener.handleMenuIngredientsChanged(job.data);
          break;

        default:
          logger.warn(`Menu received unknown internal event: ${job.name}`);
      }
    } catch (error) {
      logger.error(`Menu failed to process internal event: ${job.name}`, {
        jobId: job.id,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error; // BullMQ will retry
    }
  }

  private setupWorkerEventHandlers(): void {
    // Menu worker events
    this.menuWorker.on("completed", (job) => {
      logger.debug(`Menu completed internal job: ${job.name}`, {
        jobId: job.id,
      });
    });

    this.menuWorker.on("failed", (job, err) => {
      logger.error(`Menu failed internal job: ${job?.name}`, {
        jobId: job?.id,
        error: err.message,
        attempts: job?.attemptsMade,
      });
    });

    logger.info("Menu BullMQ workers initialized successfully");
  }

  async close(): Promise<void> {
    console.log("Shutting down menu workers...");

    await this.menuWorker.close();

    console.log("Menu workers shut down successfully");
  }
}
