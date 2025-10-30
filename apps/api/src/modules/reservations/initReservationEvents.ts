import { container } from "tsyringe";
import { ReservationWorker } from "./events/ReservationWorker";
import RedisService from "../../config/redis";

let reservationWorker: ReservationWorker | null = null;

export function initReservationEventSystem() {
  console.log("Initializing reservation events with BullMQ workers...");

  const redisService = container.resolve(RedisService);
  reservationWorker = new ReservationWorker(redisService);

  console.log("Reservation BullMQ workers initialized successfully");
}

export async function shutdownReservationEvents() {
  if (reservationWorker) {
    await reservationWorker.close();
    reservationWorker = null;
    console.log("Reservation workers shut down");
  }
}
