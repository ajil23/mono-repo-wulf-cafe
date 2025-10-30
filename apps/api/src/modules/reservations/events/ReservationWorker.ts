import { Worker } from "bullmq";
import { container } from "tsyringe";
import { ReservationEventListener } from "./listeners/ReservationEventListener";
import {
  OrderCreatedEvent,
  OrderStatusChangedEvent,
  OrderCanceledEvent,
} from "../../orders/events/OrderEvents";
import {
  PaymentCompletedEvent,
  PaymentFailedEvent,
} from "../../payments/events/PaymentEvents";
import {
  TablesCleanupCompletedEvent,
  TableStatusChangedEvent,
} from "../../tables/events/TableEvents";
import {
  ReservationCreatedEvent,
  ReservationConfirmedEvent,
  ReservationArrivedEvent,
  ReservationCanceledEvent,
  ReservationModifiedEvent,
  ReservationExpiredEvent,
  ReservationTableAssignedEvent,
  ReservationTableReleasedEvent,
} from "./ReservationEvents";
import RedisService from "../../../config/redis";
import logger from "../../../common/utils/logger";

export class ReservationWorker {
  private reservationWorker: Worker;
  private reservationListener: ReservationEventListener;

  constructor(redisService: RedisService) {
    this.reservationListener = container.resolve(ReservationEventListener);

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

    // Worker for reservation-specific events (produce & consume)
    this.reservationWorker = new Worker(
      "reservation-events",
      async (job) => {
        await this.handleReservationEvent(job);
      },
      {
        connection,
        concurrency: 5,
      }
    );

    this.setupWorkerEventHandlers();
  }

  private async handleReservationEvent(job: any): Promise<void> {
    try {
      logger.info(`Reservation processing internal event: ${job.name}`, {
        jobId: job.id,
        eventName: job.name,
      });

      switch (job.name) {
        // Cross-module events
        case OrderCreatedEvent.name:
          await this.reservationListener.handleOrderCreated(job.data);
          break;

        case OrderStatusChangedEvent.name:
          await this.reservationListener.handleOrderStatusChanged(job.data);
          break;

        case OrderCanceledEvent.name:
          await this.reservationListener.handleOrderCanceled(job.data);
          break;

        case PaymentCompletedEvent.name:
          await this.reservationListener.handlePaymentCompleted(job.data);
          break;

        case PaymentFailedEvent.name:
          await this.reservationListener.handlePaymentFailed(job.data);
          break;

        case TableStatusChangedEvent.name:
          await this.reservationListener.handleTableStatusChanged(job.data);
          break;

        case TablesCleanupCompletedEvent.name:
          await this.reservationListener.handleTablesCleanupCompleted(job.data);
          break;

        // Reservation module events
        case ReservationCreatedEvent.name:
          await this.reservationListener.handleReservationCreated(job.data);
          break;

        case ReservationConfirmedEvent.name:
          await this.reservationListener.handleReservationConfirmed(job.data);
          break;

        case ReservationArrivedEvent.name:
          await this.reservationListener.handleReservationArrived(job.data);
          break;

        case ReservationCanceledEvent.name:
          await this.reservationListener.handleReservationCanceled(job.data);
          break;

        case ReservationModifiedEvent.name:
          await this.reservationListener.handleReservationModified(job.data);
          break;

        case ReservationExpiredEvent.name:
          await this.reservationListener.handleReservationExpired(job.data);
          break;

        case ReservationTableAssignedEvent.name:
          await this.reservationListener.handleReservationTableAssigned(
            job.data
          );
          break;

        case ReservationTableReleasedEvent.name:
          await this.reservationListener.handleReservationTableReleased(
            job.data
          );
          break;

        default:
          logger.warn(
            `Reservation received unknown internal event: ${job.name}`
          );
      }
    } catch (error) {
      logger.error(
        `Reservation failed to process internal event: ${job.name}`,
        {
          jobId: job.id,
          error: error instanceof Error ? error.message : String(error),
        }
      );
      throw error; // BullMQ will retry
    }
  }

  private setupWorkerEventHandlers(): void {
    // Reservation worker events
    this.reservationWorker.on("completed", (job) => {
      logger.debug(`Reservation completed internal job: ${job.name}`, {
        jobId: job.id,
      });
    });

    this.reservationWorker.on("failed", (job, err) => {
      logger.error(`Reservation failed internal job: ${job?.name}`, {
        jobId: job?.id,
        error: err.message,
        attempts: job?.attemptsMade,
      });
    });

    logger.info("Reservation BullMQ workers initialized successfully");
  }

  async close(): Promise<void> {
    console.log("Shutting down reservation workers...");

    await this.reservationWorker.close();

    console.log("Reservation workers shut down successfully");
  }
}
