import { container } from "tsyringe";
import { OrderWorker } from "./events/OrderWorker";
import RedisService from "../../config/redis";

let orderWorker: OrderWorker | null = null;

export function initOrderEventSystem() {
  console.log("Initializing order events with BullMQ workers...");

  const redisService = container.resolve(RedisService);
  orderWorker = new OrderWorker(redisService);

  console.log("Order BullMQ workers initialized successfully");
}

export async function shutdownOrderEvents() {
  if (orderWorker) {
    await orderWorker.close();
    orderWorker = null;
    console.log("Order workers shut down");
  }
}
