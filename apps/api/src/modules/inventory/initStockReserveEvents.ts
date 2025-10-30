import { container } from "tsyringe";
import { StockReserveWorker } from "./events/StockReserveWorker";
import RedisService from "../../config/redis";

let stockReserveWorker: StockReserveWorker | null = null;

export function initStockReserveEventSystem() {
  console.log("Initializing stock reserve events with BullMQ workers...");

  const redisService = container.resolve(RedisService);
  stockReserveWorker = new StockReserveWorker(redisService);

  console.log("Stock reserve BullMQ workers initialized successfully");
}

export async function shutdownStockReserveEvents() {
  if (stockReserveWorker) {
    await stockReserveWorker.close();
    stockReserveWorker = null;
    console.log("Stock reserve workers shut down");
  }
}

// Export getter untuk diakses dari OrderService
export function getStockReserveWorker(): StockReserveWorker {
  if (!stockReserveWorker) {
    throw new Error(
      "StockReserveWorker not initialized. Call initStockReserveEventSystem() first."
    );
  }
  return stockReserveWorker;
}
