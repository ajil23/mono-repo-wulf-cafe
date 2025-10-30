import { Worker, Queue } from "bullmq";
import { container } from "tsyringe";
import { StockReserveService } from "../services/StockReserveService";
import RedisService from "../../../config/redis";
import logger from "../../../common/utils/logger";

export class StockReserveWorker {
  private worker: Worker;
  private queue: Queue;
  private stockReserveService: StockReserveService;

  constructor(redisService: RedisService) {
    this.stockReserveService = container.resolve(StockReserveService);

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

    this.queue = new Queue("stock-reserve-jobs", { connection });

    this.worker = new Worker(
      "stock-reserve-jobs",
      async (job) => {
        await this.processJob(job);
      },
      {
        connection,
        concurrency: 5,
      }
    );

    this.setupEventHandlers();
    this.startAutoReleaseScheduler();
  }

  private async processJob(job: any): Promise<void> {
    try {
      logger.info(`Processing stock reserve job: ${job.name}`, {
        jobId: job.id,
      });

      switch (job.name) {
        case "ReleaseExpiredReserveJob":
          await this.stockReserveService.releaseReserveForOrder(
            job.data.orderId,
            "PAYMENT_EXPIRED"
          );
          break;

        case "AutoReleaseScheduledJob":
          const releasedCount =
            await this.stockReserveService.autoReleaseExpiredReserves();
          if (releasedCount > 0) {
            logger.info("Auto-released expired reserves", { releasedCount });
          }
          break;

        default:
          logger.warn(`Unknown job type: ${job.name}`);
      }
    } catch (error) {
      logger.error(`Stock reserve job failed: ${job.name}`, {
        jobId: job.id,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async scheduleReleaseForOrder(
    orderId: number,
    delayMs: number
  ): Promise<string> {
    const job = await this.queue.add(
      "ReleaseExpiredReserveJob",
      { orderId },
      {
        delay: delayMs,
        jobId: `release-reserve-${orderId}`,
        removeOnComplete: 100,
        removeOnFail: 50,
        attempts: 3,
      }
    );

    logger.info("Scheduled reserve release job", {
      orderId,
      jobId: job.id,
      delayMinutes: delayMs / 60000,
    });

    return job.id!;
  }

  async cancelScheduledRelease(orderId: number): Promise<void> {
    try {
      // Hapus repeatable job via removeJobScheduler
      await this.queue.removeJobScheduler(`release-reserve-${orderId}`);

      // Hapus job instance yang mungkin sudah ada di queue
      const job = await this.queue.getJob(`release-reserve-${orderId}`);
      if (job) {
        await job.remove();
      }

      logger.info("Canceled scheduled reserve release", { orderId });
    } catch (error) {
      logger.warn("Failed to cancel scheduled release", {
        orderId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  private startAutoReleaseScheduler(): void {
    this.queue.add(
      "AutoReleaseScheduledJob",
      {},
      {
        repeat: {
          every: 60000, // Every 1 minute
        },
        jobId: "auto-release-scheduler",
        removeOnComplete: 10,
      }
    );

    logger.info("Started auto-release scheduler for expired reserves");
  }

  private setupEventHandlers(): void {
    this.worker.on("completed", (job) => {
      logger.debug(`Job completed: ${job.name}`, { jobId: job.id });
    });

    this.worker.on("failed", (job, err) => {
      logger.error(`Job failed: ${job?.name}`, {
        jobId: job?.id,
        error: err.message,
      });
    });

    logger.info("Stock reserve worker initialized");
  }

  async close(): Promise<void> {
    console.log("Shutting down stock reserve worker...");
    await this.worker.close();
    await this.queue.close();
    console.log("Stock reserve worker shut down");
  }
}
