import { container } from "tsyringe";
import RedisService from "../../config/redis";
import { SessionCleanupWorker } from "./SessionCleanupWorker";

let sessionCleanupWorker: SessionCleanupWorker | null = null;

export function initSessionCleanupWorker() {
  console.log("Initializing session cleanup worker...");

  const redisService = container.resolve(RedisService);
  sessionCleanupWorker = new SessionCleanupWorker(redisService);

  console.log("Session cleanup worker initialized successfully");
}

export async function shutdownSessionCleanupWorker() {
  if (sessionCleanupWorker) {
    await sessionCleanupWorker.close();
    sessionCleanupWorker = null;
    console.log("Session cleanup worker shut down");
  }
}

export function getSessionCleanupWorker(): SessionCleanupWorker {
  if (!sessionCleanupWorker) {
    throw new Error(
      "SessionCleanupWorker not initialized. Call initSessionCleanupWorker() first."
    );
  }
  return sessionCleanupWorker;
}
