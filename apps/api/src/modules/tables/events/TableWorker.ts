import { Worker } from "bullmq";
import { container } from "tsyringe";
import { TableEventListener } from "./listeners/TableEventListener";
import {
  OrderCreatedEvent,
  OrderStatusChangedEvent,
  OrderCanceledEvent,
} from "../../orders/events/OrderEvents";
import {
  TableStatusChangedEvent,
  TablesBatchStatusUpdatedEvent,
  QRCodeScannedEvent,
  TablesCleanupCompletedEvent,
} from "./TableEvents";
import RedisService from "../../../config/redis";
import logger from "../../../common/utils/logger";

export class TableWorker {
  private tableWorker: Worker;
  private tableListener: TableEventListener;

  constructor(redisService: RedisService) {
    this.tableListener = container.resolve(TableEventListener);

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

    // Worker for table-specific events (produce & consume)
    this.tableWorker = new Worker(
      "table-events",
      async (job) => {
        await this.handleTableEvent(job);
      },
      {
        connection,
        concurrency: 5,
      }
    );

    this.setupWorkerEventHandlers();
  }

  private async handleTableEvent(job: any): Promise<void> {
    try {
      logger.info(`Table processing internal event: ${job.name}`, {
        jobId: job.id,
        eventName: job.name,
      });

      switch (job.name) {
        case OrderCreatedEvent.name:
          await this.tableListener.handleOrderCreated(job.data);
          break;

        case OrderStatusChangedEvent.name:
          await this.tableListener.handleOrderStatusChanged(job.data);
          break;

        case OrderCanceledEvent.name:
          await this.tableListener.handleOrderCanceled(job.data);
          break;

        case TableStatusChangedEvent.name:
          await this.tableListener.handleTableStatusChanged(job.data);
          break;

        case TablesBatchStatusUpdatedEvent.name:
          await this.tableListener.handleTablesBatchStatusUpdated(job.data);
          break;

        case QRCodeScannedEvent.name:
          await this.tableListener.handleQRCodeScanned(job.data);
          break;

        case TablesCleanupCompletedEvent.name:
          await this.tableListener.handleTablesCleanupCompleted(job.data);
          break;

        default:
          logger.warn(`Table received unknown internal event: ${job.name}`);
      }
    } catch (error) {
      logger.error(`Table failed to process internal event: ${job.name}`, {
        jobId: job.id,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error; // BullMQ will retry
    }
  }

  private setupWorkerEventHandlers(): void {
    // Table worker events
    this.tableWorker.on("completed", (job) => {
      logger.debug(`Table completed internal job: ${job.name}`, {
        jobId: job.id,
      });
    });

    this.tableWorker.on("failed", (job, err) => {
      logger.error(`Table failed internal job: ${job?.name}`, {
        jobId: job?.id,
        error: err.message,
        attempts: job?.attemptsMade,
      });
    });

    logger.info("Table BullMQ workers initialized successfully");
  }

  async close(): Promise<void> {
    console.log("Shutting down table workers...");

    await this.tableWorker.close();

    console.log("Table workers shut down successfully");
  }
}
