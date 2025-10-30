import { Worker, Queue } from "bullmq";
import { container } from "tsyringe";
import { GuestSessionRepository } from "./GuestSessionRepository";
import RedisService from "../../config/redis";
import logger from "../../common/utils/logger";
import { SocketEvent, SocketRoom, SocketService } from "../socket";

export class SessionCleanupWorker {
  private worker: Worker;
  private queue: Queue;
  private guestSessionRepository: GuestSessionRepository;
  private socketService: SocketService;

  constructor(redisService: RedisService) {
    this.guestSessionRepository = container.resolve(GuestSessionRepository);
    this.socketService = container.resolve(SocketService);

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

    this.queue = new Queue("session-cleanup", { connection });

    this.worker = new Worker(
      "session-cleanup",
      async (job) => await this.processJob(job),
      { connection, concurrency: 3 }
    );

    this.startAutoCleanup();
  }

  private async processJob(job: any): Promise<void> {
    try {
      if (job.name === "AutoCleanupExpiredSessions") {
        const { count, deletedSessions } =
          await this.guestSessionRepository.deleteExpired();

        if (count > 0) {
          logger.info("🧹 Cleaned up expired guest sessions", {
            count,
            tables: deletedSessions.map((s) => s.tableId),
          });

          // 🔥 Broadcast ke customer di meja (existing)
          deletedSessions.forEach(({ tableId }) => {
            this.socketService.broadcastToTable(tableId, {
              type: SocketEvent.SESSION_EXPIRED,
              data: {
                message: "Session expired. Please scan the QR again.",
                tableId,
              },
            });
          });

          // ✅ NEW: Broadcast ke staff/cashier room
          deletedSessions.forEach(({ tableId }) => {
            this.socketService.broadcastToRoom(SocketRoom.STAFF, {
              type: SocketEvent.SESSION_EXPIRED,
              data: {
                tableId,
                message: "Guest session expired",
              },
            });
          });
        }
      }
    } catch (error) {
      logger.error("Session cleanup job failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  private startAutoCleanup(): void {
    this.queue.add(
      "AutoCleanupExpiredSessions",
      {},
      {
        repeat: { every: 120000 }, // Every 2 minutes
        jobId: "auto-cleanup-sessions",
      }
    );
    logger.info("Started auto session cleanup");
  }

  async close(): Promise<void> {
    await this.worker.close();
    await this.queue.close();
  }
}
