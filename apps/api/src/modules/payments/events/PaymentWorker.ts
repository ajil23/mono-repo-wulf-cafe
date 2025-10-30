import { Worker } from "bullmq";
import { container } from "tsyringe";
import { PaymentEventListener } from "./listeners/PaymentEventListener";
import {
  PaymentInitiatedEvent,
  PaymentCompletedEvent,
  PaymentFailedEvent,
  PaymentRefundedEvent,
} from "./PaymentEvents";
import { OrderCanceledEvent } from "../../orders/events/OrderEvents";
import RedisService from "../../../config/redis";
import logger from "../../../common/utils/logger";

export class PaymentWorker {
  private paymentWorker: Worker;
  private paymentListener: PaymentEventListener;

  constructor(redisService: RedisService) {
    this.paymentListener = container.resolve(PaymentEventListener);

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

    // Worker for payment-specific events (produce & consume)
    this.paymentWorker = new Worker(
      "payment-events",
      async (job) => {
        await this.handlePaymentEvent(job);
      },
      {
        connection,
        concurrency: 5,
      }
    );

    this.setupWorkerEventHandlers();
  }

  private async handlePaymentEvent(job: any): Promise<void> {
    try {
      logger.info(`Payment processing internal event: ${job.name}`, {
        jobId: job.id,
        eventName: job.name,
      });

      switch (job.name) {
        case OrderCanceledEvent.name:
          await this.paymentListener.handleOrderCanceled(job.data);
          break;
        case PaymentInitiatedEvent.name:
          await this.paymentListener.handlePaymentInitiated(job.data);
          break;

        case PaymentCompletedEvent.name:
          await this.paymentListener.handlePaymentCompleted(job.data);
          break;

        case PaymentFailedEvent.name:
          await this.paymentListener.handlePaymentFailed(job.data);
          break;

        case PaymentRefundedEvent.name:
          await this.paymentListener.handlePaymentRefunded(job.data);
          break;

        default:
          logger.warn(`Payment received unknown internal event: ${job.name}`);
      }
    } catch (error) {
      logger.error(`Payment failed to process internal event: ${job.name}`, {
        jobId: job.id,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error; // BullMQ will retry
    }
  }

  private setupWorkerEventHandlers(): void {
    // Payment worker events
    this.paymentWorker.on("completed", (job) => {
      logger.debug(`Payment completed internal job: ${job.name}`, {
        jobId: job.id,
      });
    });

    this.paymentWorker.on("failed", (job, err) => {
      logger.error(`Payment failed internal job: ${job?.name}`, {
        jobId: job?.id,
        error: err.message,
        attempts: job?.attemptsMade,
      });
    });

    logger.info("Payment BullMQ workers initialized successfully");
  }

  async close(): Promise<void> {
    console.log("Shutting down payment workers...");

    await this.paymentWorker.close();

    console.log("Payment workers shut down successfully");
  }
}
