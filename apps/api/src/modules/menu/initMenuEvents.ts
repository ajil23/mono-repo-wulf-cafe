import { container } from "tsyringe";
import { MenuWorker } from "./events/MenuWorker";
import RedisService from "../../config/redis";

let menuWorker: MenuWorker | null = null;

export function initMenuEventSystem() {
  console.log("Initializing menu events with BullMQ workers...");

  const redisService = container.resolve(RedisService);
  menuWorker = new MenuWorker(redisService);

  console.log("Menu BullMQ workers initialized successfully");
}

export async function shutdownMenuEvents() {
  if (menuWorker) {
    await menuWorker.close();
    menuWorker = null;
    console.log("Menu workers shut down");
  }
}
