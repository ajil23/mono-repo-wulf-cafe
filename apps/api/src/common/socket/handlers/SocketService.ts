import { Server as HTTPServer } from "http";
import config from "../../../config";
import { Server, Socket } from "socket.io";
import { injectable } from "tsyringe";
import logger from "../../utils/logger";
import { SocketEvent } from "./SocketEvents";
import { SocketRoom } from "./SocketRooms";

interface SocketPayload {
  type: SocketEvent;
  data: any;
  timestamp?: Date;
}

@injectable()
export class SocketService {
  private io: Server | null = null;
  private static instance: SocketService;

  constructor() {
    if (SocketService.instance) {
      return SocketService.instance;
    }
    SocketService.instance = this;
    logger.info("SocketService instance created (Singleton)");
  }

  /**
   * Initialize Socket.IO server
   * Called once from server.ts during app startup
   */
  initialize(httpServer: HTTPServer): void {
    if (this.io) {
      logger.warn("Socket.IO already initialized");
      return;
    }

    this.io = new Server(httpServer, {
      path: config.socket.path,
      cors: config.socket.cors,
      transports: ["websocket", "polling"],
      pingTimeout: 60000,
      pingInterval: 25000,
    });

    this.setupConnectionHandler();
    logger.info("Socket.IO server initialized successfully");
  }

  /**
   * Setup connection handling dengan authentication
   *
   * Query params dari client:
   * - role: 'staff' | 'admin' | 'kitchen' | 'customer'
   * - staffId: number (untuk staff/kitchen)
   * - tableId: number (untuk customer)
   */
  private setupConnectionHandler(): void {
    if (!this.io) return;

    this.io.on("connection", (socket: Socket) => {
      const { role, staffId, tableId } = socket.handshake.query;

      logger.info("Client connected", {
        socketId: socket.id,
        role,
        staffId,
        tableId,
      });

      // Auto-join rooms berdasarkan role
      this.handleRoomJoin(
        socket,
        role as string,
        staffId as string,
        tableId as string
      );

      // Handle disconnection
      socket.on("disconnect", (reason) => {
        logger.info("Client disconnected", {
          socketId: socket.id,
          reason,
          role,
        });
      });

      // Handle errors
      socket.on("error", (error) => {
        logger.error("Socket error", {
          socketId: socket.id,
          error: error.message,
          role,
        });
      });

      // FIX: Join room dengan acknowledgment
      socket.on("join_room", (roomName: string, callback?: Function) => {
        socket.join(roomName);
        logger.debug("Client joined room manually", {
          socketId: socket.id,
          room: roomName,
        });

        // Send acknowledgment jika callback diberikan
        if (callback && typeof callback === "function") {
          callback({ success: true, room: roomName });
        }
      });

      socket.on("leave_room", (roomName: string, callback?: Function) => {
        socket.leave(roomName);
        logger.debug("Client left room manually", {
          socketId: socket.id,
          room: roomName,
        });

        if (callback && typeof callback === "function") {
          callback({ success: true, room: roomName });
        }
      });
    });
  }

  /**
   * Handle automatic room assignment berdasarkan user role
   */
  private handleRoomJoin(
    socket: Socket,
    role?: string,
    staffId?: string,
    tableId?: string
  ): void {
    const rooms: string[] = [];

    // Staff & Admin mendapat akses penuh ke semua rooms
    if (role === "staff" || role === "admin") {
      rooms.push(SocketRoom.STAFF, SocketRoom.MANAGEMENT, SocketRoom.KITCHEN);
      socket.join(rooms);

      logger.info("Staff/Admin joined all operational rooms", {
        socketId: socket.id,
        staffId,
        rooms,
      });
    }
    // Kitchen staff hanya akses kitchen room
    else if (role === "kitchen") {
      rooms.push(SocketRoom.KITCHEN);
      socket.join(rooms);

      logger.info("Kitchen staff joined kitchen room", {
        socketId: socket.id,
        staffId,
      });
    }
    // Customer join customer room dan room spesifik untuk table mereka
    else if (role === "customer" && tableId) {
      const tableRoom = `${SocketRoom.TABLE_PREFIX}${tableId}`;
      rooms.push(SocketRoom.CUSTOMERS, tableRoom);
      socket.join(rooms);

      logger.info("Customer joined rooms", {
        socketId: socket.id,
        tableId,
        rooms,
      });
    }
  }

  // ===============================================
  // FIX: Broadcast langsung ke event type
  // ===============================================

  /**
   * NEW: Broadcast dengan emit langsung ke event type
   * Lebih reliable dan follow Socket.IO best practice
   */
  broadcastToRoom(room: string, payload: SocketPayload): void {
    if (!this.io) {
      logger.warn("Socket.IO not initialized, cannot broadcast", { room });
      return;
    }

    const enhancedPayload = {
      ...payload.data,
      timestamp: payload.timestamp || new Date(),
    };

    // FIX: Emit langsung ke event type, bukan ke "message"
    this.io.to(room).emit(payload.type, enhancedPayload);

    logger.debug("Broadcast to room", {
      room,
      event: payload.type,
      dataKeys: Object.keys(payload.data || {}),
    });
  }

  /**
   * Broadcast to multiple rooms sekaligus
   *
   * USAGE di EventListener:
   * this.socketService.broadcastToRooms(
   *   [SocketRoom.KITCHEN, SocketRoom.STAFF],
   *   { type: SocketEvent.ORDER_CREATED, data: orderData }
   * );
   */
  broadcastToRooms(rooms: string[], payload: SocketPayload): void {
    rooms.forEach((room) => this.broadcastToRoom(room, payload));
  }

  /**
   * Broadcast to specific table (customer notification)
   *
   * USAGE di EventListener:
   * this.socketService.broadcastToTable(tableId, {
   *   type: SocketEvent.ORDER_READY_FOR_SERVING,
   *   data: { orderId, message: "Your order is ready!" }
   * });
   */
  broadcastToTable(tableId: number, payload: SocketPayload): void {
    this.broadcastToRoom(`${SocketRoom.TABLE_PREFIX}${tableId}`, payload);
  }

  /**
   * Broadcast to specific reservation
   *
   * USAGE di EventListener:
   * this.socketService.broadcastToReservation(reservationId, {
   *   type: SocketEvent.RESERVATION_CONFIRMED,
   *   data: reservationData
   * });
   */
  broadcastToReservation(reservationId: number, payload: SocketPayload): void {
    this.broadcastToRoom(
      `${SocketRoom.RESERVATION_PREFIX}${reservationId}`,
      payload
    );
  }

  /**
   * Broadcast to ALL connected clients (use sparingly!)
   *
   * USAGE: System-wide announcements only
   * this.socketService.broadcastToAll({
   *   type: 'system.maintenance',
   *   data: { message: "System will restart in 5 minutes" }
   * });
   */
  broadcastToAll(payload: SocketPayload): void {
    if (!this.io) {
      logger.warn("Socket.IO not initialized, cannot broadcast");
      return;
    }

    const enhancedPayload = {
      ...payload.data,
      timestamp: payload.timestamp || new Date(),
    };

    this.io.emit(payload.type, enhancedPayload);

    logger.info("Broadcast to all clients", {
      event: payload.type,
    });
  }

  // ===============================================
  // UTILITY METHODS
  // ===============================================

  /**
   * Get Socket.IO instance untuk advanced usage
   * Hanya digunakan jika benar-benar butuh akses langsung ke io
   */
  getIO(): Server | null {
    return this.io;
  }

  /**
   * Check berapa banyak clients di room tertentu
   */
  async getRoomSize(room: string): Promise<number> {
    if (!this.io) return 0;

    const sockets = await this.io.in(room).fetchSockets();
    return sockets.length;
  }

  /**
   * Check apakah ada clients di room tertentu
   * Berguna untuk decision making (e.g., skip broadcast jika tidak ada listener)
   */
  async hasClientsInRoom(room: string): Promise<boolean> {
    const size = await this.getRoomSize(room);
    return size > 0;
  }

  /**
   * Get all connected socket IDs in a room
   */
  async getSocketsInRoom(room: string): Promise<string[]> {
    if (!this.io) return [];

    const sockets = await this.io.in(room).fetchSockets();
    return sockets.map((socket) => socket.id);
  }

  /**
   * Disconnect specific socket by ID
   * Useful for force logout scenarios
   */
  disconnectSocket(socketId: string): void {
    if (!this.io) return;

    const sockets = this.io.sockets.sockets;
    const socket = sockets.get(socketId);

    if (socket) {
      socket.disconnect(true);
      console.log("Socket forcefully disconnected", { socketId });
    }
  }

  /**
   * Get statistics about connected clients
   */
  async getConnectionStats(): Promise<{
    total: number;
    byRoom: Record<string, number>;
  }> {
    if (!this.io) {
      return { total: 0, byRoom: {} };
    }

    const allSockets = await this.io.fetchSockets();
    const total = allSockets.length;

    const byRoom: Record<string, number> = {};
    const rooms = [
      SocketRoom.KITCHEN,
      SocketRoom.STAFF,
      SocketRoom.MANAGEMENT,
      SocketRoom.CUSTOMERS,
    ];

    for (const room of rooms) {
      byRoom[room] = await this.getRoomSize(room);
    }

    return { total, byRoom };
  }

  // ===============================================
  // LIFECYCLE MANAGEMENT
  // ===============================================

  /**
   * Graceful shutdown
   * Called during app shutdown
   */
  async close(): Promise<void> {
    if (!this.io) {
      console.log("Socket.IO not initialized, nothing to close");
      return;
    }

    console.log("Initiating Socket.IO graceful shutdown");

    try {
      this.broadcastToAll({
        type: "system.shutdown" as SocketEvent,
        data: { message: "Server is shutting down" },
      });

      await new Promise((resolve) => setTimeout(resolve, 250));
    } catch (err) {
      console.warn("Failed to broadcast shutdown:", (err as Error).message);
    }

    try {
      this.io.disconnectSockets(true);
      await new Promise((resolve) => setImmediate(resolve));
    } catch (err) {
      console.warn("Error disconnecting sockets:", (err as Error).message);
    }

    try {
      await new Promise<void>((resolve) => {
        this.io!.close(() => {
          console.log("Socket.IO server instance closed");
          resolve();
        });
      });
    } catch (err) {
      console.warn("Error closing server:", (err as Error).message);
    }

    this.io = null;
  }

  /**
   * Health check untuk monitoring
   */
  isHealthy(): boolean {
    return this.io !== null;
  }
}
