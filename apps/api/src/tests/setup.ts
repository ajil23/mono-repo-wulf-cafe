import "reflect-metadata";
import { EventBus } from "@/common/utils/eventBus/EventBus";

// reset state sebelum setiap test
beforeEach(() => {
  const bus = new EventBus();
  (bus as any).handlers = {};
  jest.clearAllMocks();
});
