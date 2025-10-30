import { container } from "tsyringe";
import { InventoryWorker } from "./events/InventoryWorker";
import RedisService from "../../config/redis";

let inventoryWorker: InventoryWorker | null = null;

export function initInventoryEventSystem() {
  console.log("Initializing inventory events with BullMQ workers...");

  const redisService = container.resolve(RedisService);
  inventoryWorker = new InventoryWorker(redisService);

  console.log("Inventory BullMQ workers initialized successfully");
}

export async function shutdownInventoryEvents() {
  if (inventoryWorker) {
    await inventoryWorker.close();
    inventoryWorker = null;
    console.log("Inventory workers shut down");
  }
}
