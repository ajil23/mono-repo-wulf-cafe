import { io, Socket } from "socket.io-client";
import { SocketEvent, SocketRoom } from "@wulfcafe/shared";
import { useSocketStore } from "../stores/socket.store";

class SocketClient {
  private socket: Socket | null = null;
  private joinedRooms: Set<string> = new Set();
  private reconnectHandlers: Array<() => void> = [];

  constructor() {
    if (typeof window !== "undefined") {
      this.connect();
    }
  }

  private connect() {
    const socketUrl =
      process.env.NEXT_PUBLIC_SOCKET_IO_API_URL || "http://localhost:3001";

    this.socket = io(socketUrl, {
      path: "/socket.io",
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
      withCredentials: true,
      query: {
        role: "customer",
      },
      autoConnect: true,
      timeout: 10000,
    });

    this.setupDefaultHandlers();
  }

  private setupDefaultHandlers() {
    if (!this.socket) return;

    this.socket.on("connect", () => {
      console.log("✅ Socket connected:", this.socket?.id);

      useSocketStore.getState().setConnected(true);

      // FIX: Auto rejoin semua room yang pernah di-join
      this.rejoinAllRooms();

      // FIX: Trigger custom reconnect handlers
      this.reconnectHandlers.forEach((handler) => handler());
    });

    this.socket.on("disconnect", (reason) => {
      console.warn("❌ Socket disconnected:", reason);

      useSocketStore.getState().setConnected(false);

      if (reason === "io server disconnect") {
        this.socket?.connect();
      }
    });

    this.socket.on("connect_error", (error) => {
      console.error("🔥 Socket connection error:", error.message);

      useSocketStore.getState().setConnected(false);
    });

    this.socket.on("error", (error: any) => {
      console.error("🔥 Socket error from server:", error);
    });
  }

  // ===============================================
  // FIX: Room Management dengan Acknowledgment
  // ===============================================

  /**
   * Join room dengan acknowledgment dari server
   * Returns promise yang resolve setelah join berhasil
   */
  async joinRoom(room: string): Promise<boolean> {
    if (!this.socket?.connected) {
      console.warn("⚠️ Cannot join room: socket not connected");
      return false;
    }

    return new Promise((resolve) => {
      this.socket!.emit("join_room", room, (response: any) => {
        if (response?.success) {
          this.joinedRooms.add(room);
          console.log(`✅ Joined room: ${room}`);
          resolve(true);
        } else {
          console.error(`❌ Failed to join room: ${room}`);
          resolve(false);
        }
      });
    });
  }

  async leaveRoom(room: string): Promise<boolean> {
    if (!this.socket?.connected) {
      console.warn("⚠️ Cannot leave room: socket not connected");
      return false;
    }

    return new Promise((resolve) => {
      this.socket!.emit("leave_room", room, (response: any) => {
        if (response?.success) {
          this.joinedRooms.delete(room);
          console.log(`🚪 Left room: ${room}`);
          resolve(true);
        } else {
          console.error(`❌ Failed to leave room: ${room}`);
          resolve(false);
        }
      });
    });
  }

  async joinPrefixedRoom(
    prefix: SocketRoom,
    id: number | string
  ): Promise<boolean> {
    const room = `${prefix}${id}`;
    console.log(`🔗 Joining prefixed room: ${room}`);
    return this.joinRoom(room);
  }

  async leavePrefixedRoom(
    prefix: SocketRoom,
    id: number | string
  ): Promise<boolean> {
    const room = `${prefix}${id}`;
    return this.leaveRoom(room);
  }

  /**
   * FIX: Auto rejoin semua room setelah reconnect
   */
  private async rejoinAllRooms() {
    if (this.joinedRooms.size === 0) {
      console.log("ℹ️ No rooms to rejoin");
      return;
    }

    console.log(`🔄 Rejoining ${this.joinedRooms.size} rooms...`);

    const roomsArray = Array.from(this.joinedRooms);

    // Clear set dulu, nanti akan di-add lagi saat join berhasil
    this.joinedRooms.clear();

    // Rejoin semua room
    for (const room of roomsArray) {
      await this.joinRoom(room);
    }

    console.log("✅ All rooms rejoined");
  }

  /**
   * FIX: Register handler yang dipanggil saat reconnect
   * Berguna untuk hook yang perlu re-setup listener
   */
  onReconnect(handler: () => void) {
    this.reconnectHandlers.push(handler);
  }

  /**
   * FIX: Unregister reconnect handler
   */
  offReconnect(handler: () => void) {
    this.reconnectHandlers = this.reconnectHandlers.filter(
      (h) => h !== handler
    );
  }

  // ===============================================
  // EVENT HANDLING (Simplified)
  // ===============================================

  on<T = any>(event: SocketEvent | string, callback: (data: T) => void) {
    if (!this.socket) return;
    this.socket.on(event, callback);
  }

  off(event: SocketEvent | string, callback?: (data: any) => void) {
    if (!this.socket) return;
    this.socket.off(event, callback);
  }

  emit(event: string, data?: any) {
    if (!this.socket?.connected) {
      console.warn("⚠️ Cannot emit: socket not connected");
      return;
    }
    this.socket.emit(event, data);
  }

  // ===============================================
  // UTILITIES
  // ===============================================

  isConnected() {
    return this.socket?.connected ?? false;
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.joinedRooms.clear();

      useSocketStore.getState().setConnected(false);
    }
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  reconnect() {
    if (this.socket) {
      this.socket.connect();
    } else {
      this.connect();
    }
  }

  /**
   * Get list of currently joined rooms
   */
  getJoinedRooms(): string[] {
    return Array.from(this.joinedRooms);
  }
}

export const socketClient = new SocketClient();
export default socketClient;
