import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import socketClient from "@/lib/socket/client";
import { SocketEvent, SocketRoom } from "@wulfcafe/shared";
import { useSocketStore } from "../../stores/socket.store";

/**
 * Base Socket Hook Configuration
 */
interface BaseSocketConfig {
  /** Room untuk di-join (bisa single room atau array) */
  rooms?: string | string[];

  /** Event listeners mapping: { eventName: handler } */
  eventHandlers: Record<string, (data: any) => void>;

  /** Query keys untuk invalidate saat receive event */
  queryKeysToInvalidate?: string[][];

  /** Custom cleanup logic */
  onCleanup?: () => void;

  /** Dependencies untuk useEffect */
  deps?: any[];
}

/**
 * BASE SOCKET HOOK (versi Zustand)
 *
 * 1. Tunggu socket connected (via Zustand, bukan polling)
 * 2. Join room dengan ack
 * 3. Register event listeners
 * 4. Cleanup saat unmount
 * 5. Auto rejoin saat reconnect
 *
 * @example
 * useBaseSocket({
 *   rooms: SocketRoom.KITCHEN,
 *   eventHandlers: {
 *     [SocketEvent.KITCHEN_TICKET_CREATED]: handleTicketCreated,
 *   },
 *   queryKeysToInvalidate: [["kitchen", "tickets"]],
 * });
 */
export function useBaseSocket(config: BaseSocketConfig) {
  const queryClient = useQueryClient();
  const isConnected = useSocketStore((s) => s.isConnected); // ⬅️ Reactive ke Zustand
  const hasJoinedRef = useRef(false);
  const cleanupFnsRef = useRef<Array<() => void>>([]);

  const {
    rooms,
    eventHandlers,
    queryKeysToInvalidate = [],
    onCleanup,
    deps = [],
  } = config;

  useEffect(() => {
    // Kalau socket belum connect, jangan setup dulu
    if (!isConnected) return;

    const roomArray = rooms ? (Array.isArray(rooms) ? rooms : [rooms]) : [];

    // ===============================================
    // STEP 1: Join Rooms
    // ===============================================
    const joinRooms = async () => {
      if (hasJoinedRef.current) return;

      if (roomArray.length === 0) {
        hasJoinedRef.current = true;
        return;
      }

      console.log(`🔗 Joining rooms:`, roomArray);

      // Join semua room secara parallel
      const results = await Promise.all(
        roomArray.map((room) => socketClient.joinRoom(room))
      );

      // Check apakah semua join berhasil
      const allSuccess = results.every((success) => success);

      if (allSuccess) {
        hasJoinedRef.current = true;
        console.log(`✅ Successfully joined all rooms`);
      } else {
        console.error(`❌ Failed to join some rooms`);
      }
    };

    // ===============================================
    // STEP 2: Register Event Listeners
    // ===============================================
    const registerListeners = () => {
      Object.entries(eventHandlers).forEach(([event, handler]) => {
        // Wrap handler dengan auto invalidate queries
        const wrappedHandler = (data: any) => {
          console.log(`📨 Received event: ${event}`, data);

          // Execute original handler
          handler(data);

          // Auto invalidate queries jika ada
          queryKeysToInvalidate.forEach((queryKey) => {
            queryClient.invalidateQueries({ queryKey });
          });
        };

        socketClient.on(event as SocketEvent, wrappedHandler);

        // Store cleanup function
        cleanupFnsRef.current.push(() => {
          socketClient.off(event as SocketEvent, wrappedHandler);
        });
      });

      console.log(
        `✅ Registered ${Object.keys(eventHandlers).length} event listeners`
      );
    };

    // ===============================================
    // STEP 3: Setup Reconnect Handler
    // ===============================================
    const reconnectHandler = () => {
      console.log(`🔄 Reconnected, re-registering listeners...`);
      registerListeners(); // rooms sudah auto rejoin di socketClient
    };

    socketClient.onReconnect(reconnectHandler);
    cleanupFnsRef.current.push(() => {
      socketClient.offReconnect(reconnectHandler);
    });

    // ===============================================
    // EXECUTE SETUP
    // ===============================================
    const setup = async () => {
      await joinRooms();
      registerListeners();
    };

    setup();

    // ===============================================
    // CLEANUP
    // ===============================================
    return () => {
      console.log(`🧹 Cleaning up socket hook...`);

      cleanupFnsRef.current.forEach((fn) => fn());
      cleanupFnsRef.current = [];

      // Execute all cleanup functions
      roomArray.forEach((room) => {
        socketClient.leaveRoom(room);
      });

      hasJoinedRef.current = false;

      // Custom cleanup
      if (onCleanup) onCleanup();
    };
  }, [isConnected, queryClient, ...deps]);

  return {
    isConnected,
  };
}
