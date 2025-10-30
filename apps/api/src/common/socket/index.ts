import { Server as HTTPServer } from "http";
import { SocketService } from "./handlers/SocketService";
import { container } from "tsyringe";
import logger from "../utils/logger";

let socketService: SocketService;

/**
 * Initialize Socket.IO service
 * This should be called before event systems initialization
 */
export function initializeSocketIO(httpServer: HTTPServer): SocketService {
  try {
    logger.info("Initializing Socket.IO service...");

    // Resolve SocketService from container (ensures singleton pattern)
    socketService = container.resolve(SocketService);

    // Initialize the socket service with the HTTP server
    socketService.initialize(httpServer);

    logger.info("Socket.IO service initialized successfully");

    return socketService;
  } catch (error) {
    logger.logError(error as Error, {
      context: "socket_io_initialization",
    });
    throw new Error(
      `Socket.IO initialization failed: ${(error as Error).message}`
    );
  }
}

/**
 * Get the initialized SocketService instance
 */
export function getSocketService(): SocketService {
  if (!socketService) {
    throw new Error(
      "SocketService not initialized. Call initializeSocketIO() first."
    );
  }
  return socketService;
}

export { SocketService } from "./handlers/SocketService";
export { SocketEvent } from "./handlers/SocketEvents";
export { SocketRoom } from "./handlers/SocketRooms";
