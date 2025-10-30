import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import { Queue } from "bullmq";
import { Router } from "express";
import { container } from "tsyringe";
import RedisService from "./redis";
import logger from "../common/utils/logger";

class BullBoardManager {
  private serverAdapter: ExpressAdapter | null = null;
  private initPromise: Promise<ExpressAdapter> | null = null;
  private isInitialized = false;

  /**
   * Initialize Bull Board (called once from server.ts after Redis ready)
   */
  async initialize(): Promise<ExpressAdapter> {
    // Prevent multiple initializations
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = this._doInitialize();
    return this.initPromise;
  }

  private async _doInitialize(): Promise<ExpressAdapter> {
    try {
      logger.info("Setting up Bull Board...");

      const redisService = container.resolve(RedisService);
      const redisClient = redisService.getRedisClient();

      // Redis connection config for BullMQ
      const redisConnection = {
        host: redisClient.options.host,
        port: redisClient.options.port,
        username: redisClient.options.username,
        password: redisClient.options.password,
        maxRetriesPerRequest: null,
        retryDelayOnFailover: 100,
        enableReadyCheck: false,
      };

      // Queue names
      const queueNames = [
        "kitchen-events",
        "menu-events",
        "table-events",
        "inventory-events",
        "order-events",
        "payment-events",
        "reservation-events",
      ];

      // Create queue instances
      const queues = queueNames.map((queueName) => {
        const queue = new Queue(queueName, {
          connection: redisConnection,
        });

        logger.info(`Bull Board: Connected to queue ${queueName}`);
        return new BullMQAdapter(queue);
      });

      // Setup Express adapter
      this.serverAdapter = new ExpressAdapter();
      this.serverAdapter.setBasePath("/api/bull-board");

      // Create Bull Board
      createBullBoard({
        queues,
        serverAdapter: this.serverAdapter,
      });

      this.isInitialized = true;

      logger.info("✅ Bull Board setup completed");
      logger.info(`📊 Monitoring ${queues.length} queues`);
      logger.info("🌐 Access at: /api/bull-board");

      return this.serverAdapter;
    } catch (error) {
      this.initPromise = null; // Reset untuk bisa retry
      logger.logError(error as Error, {
        context: "bull_board_setup",
      });
      throw error;
    }
  }

  /**
   * Get router (returns null if not initialized yet)
   */
  getRouter(): Router | null {
    return this.serverAdapter?.getRouter() || null;
  }

  /**
   * Check if Bull Board is ready
   */
  isReady(): boolean {
    return this.isInitialized && this.serverAdapter !== null;
  }

  /**
   * Wait for Bull Board to be ready (with timeout)
   */
  async waitForReady(timeoutMs: number = 10000): Promise<boolean> {
    if (this.isReady()) return true;
    if (!this.initPromise) return false;

    try {
      await Promise.race([
        this.initPromise,
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Timeout")), timeoutMs)
        ),
      ]);
      return this.isReady();
    } catch {
      return false;
    }
  }
}

// Export singleton instance
export const bullBoardManager = new BullBoardManager();
