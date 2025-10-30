import { container } from "tsyringe";
import { TableWorker } from "./events/TableWorker";
import RedisService from "../../config/redis";

let tableWorker: TableWorker | null = null;

export function initTableEventSystem() {
  console.log("Initializing table events with BullMQ workers...");

  const redisService = container.resolve(RedisService);
  tableWorker = new TableWorker(redisService);

  console.log("Table BullMQ workers initialized successfully");
}

export async function shutdownTableEvents() {
  if (tableWorker) {
    await tableWorker.close();
    tableWorker = null;
    console.log("Table workers shut down");
  }
}
