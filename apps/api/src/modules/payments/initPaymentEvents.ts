import { container } from "tsyringe";
import { PaymentWorker } from "./events/PaymentWorker";
import RedisService from "../../config/redis";

let paymentWorker: PaymentWorker | null = null;

export function initPaymentEventSystem() {
  console.log("Initializing payment events with BullMQ workers...");

  const redisService = container.resolve(RedisService);
  paymentWorker = new PaymentWorker(redisService);

  console.log("Payment BullMQ workers initialized successfully");
}

export async function shutdownPaymentEvents() {
  if (paymentWorker) {
    await paymentWorker.close();
    paymentWorker = null;
    console.log("Payment workers shut down");
  }
}
