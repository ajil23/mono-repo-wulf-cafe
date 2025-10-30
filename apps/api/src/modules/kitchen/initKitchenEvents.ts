import { container } from "tsyringe";
import { KitchenWorker } from "./events/KitchenWorker";
import RedisService from "../../config/redis";

let kitchenWorker: KitchenWorker | null = null;

export function initKitchenEventSystem() {
  console.log("Initializing kitchen events with BullMQ workers...");

  const redisService = container.resolve(RedisService);
  kitchenWorker = new KitchenWorker(redisService);

  console.log("Kitchen BullMQ workers initialized successfully");
}

export async function shutdownKitchenEvents() {
  if (kitchenWorker) {
    await kitchenWorker.close();
    kitchenWorker = null;
    console.log("Kitchen workers shut down");
  }
}
