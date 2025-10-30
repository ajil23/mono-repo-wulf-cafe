export enum RoleName {
  ADMIN = "ADMIN",
  CHEF = "CHEF",
  HEADCHEF = "HEADCHEF",
  CASHIER = "CASHIER",
  WAITER = "WAITER",
}

export enum TableStatus {
  AVAILABLE = "AVAILABLE",
  OCCUPIED = "OCCUPIED",
  RESERVED = "RESERVED",
  MAINTENANCE = "MAINTENANCE",
}

export enum OrderSource {
  QR_SCAN = "QR_SCAN",
  RESERVATION = "RESERVATION",
  WALK_IN = "WALK_IN",
}

export enum OrderStatus {
  PENDING = "PENDING",
  PENDING_ARRIVAL = "PENDING_ARRIVAL",
  PREPARING = "PREPARING",
  COMPLETED = "COMPLETED",
  READY = "READY",
  SERVED = "SERVED",
  CANCELED = "CANCELED",
}

export enum OrderItemStatus {
  PENDING = "PENDING",
  PENDING_ARRIVAL = "PENDING_ARRIVAL",
  PREPARING = "PREPARING",
  COMPLETED = "COMPLETED",
  READY = "READY",
  SERVED = "SERVED",
  CANCELED = "CANCELED",
}

export enum PaymentMethod {
  QRIS = "QRIS",
  GATEWAY = "GATEWAY",
  CASH = "CASH",
}

export enum PaymentStatus {
  PENDING = "PENDING",
  SUCCESS = "SUCCESS",
  FAILED = "FAILED",
  REFUNDED = "REFUNDED",
}

export enum ReservationStatus {
  PENDING = "PENDING",
  CONFIRMED = "CONFIRMED",
  ARRIVED = "ARRIVED",
  COMPLETED = "COMPLETED",
  CANCELED = "CANCELED",
  EXPIRED = "EXPIRED",
}

// Socket Events - dari SocketEvents.ts
export enum SocketEvent {
  // Table events
  TABLE_STATUS_CHANGED = "table.status_changed",
  TABLE_BATCH_UPDATED = "tables.batch_updated",
  QR_SCANNED = "qr.scanned",
  TABLE_CLEANUP_COMPLETED = "table.cleanup_completed",
  TABLES_BATCH_CLEANUP_COMPLETED = "tables.batch_cleanup_completed",

  // Order events
  ORDER_CREATED = "order.created",
  ORDER_STATUS_CHANGED = "order.status_changed",
  ORDER_CANCELED = "order.canceled",

  // Kitchen events
  KITCHEN_TICKET_CREATED = "kitchen.ticket_created",
  ORDER_ITEM_READY = "kitchen.item_ready",
  ORDER_READY_FOR_SERVING = "kitchen.order_ready",
  ORDER_AUTO_SERVED = "kitchen.order_auto_served",

  // Payment events
  PAYMENT_INITIATED = "payment.initiated",
  PAYMENT_COMPLETED = "payment.completed",
  PAYMENT_FAILED = "payment.failed",
  PAYMENT_REFUNDED = "payment.refunded",

  // Reservation events
  RESERVATION_CREATED = "reservation.created",
  RESERVATION_CONFIRMED = "reservation.confirmed",
  RESERVATION_ARRIVED = "reservation.customer_arrived",
  RESERVATION_CANCELED = "reservation.canceled",
  RESERVATION_MODIFIED = "reservation.modified",

  // Inventory events
  LOW_STOCK_ALERT = "inventory.low_stock_alert",
  STOCK_TRANSACTION_CREATED = "stock.transaction_created",
  MENU_AVAILABILITY_CHANGED = "menu.availability_changed",

  // Stock Reserve events
  STOCK_RESERVED = "inventory.stock_reserved",
  STOCK_RESERVE_FAILED = "inventory.stock_reserve_failed",
  STOCK_RESERVE_RELEASED = "inventory.stock_reserve_released",
  STOCK_RESERVE_CONVERTED = "inventory.stock_reserve_converted",

  SESSION_EXPIRED = "session.expired",
}

export enum SocketRoom {
  KITCHEN = "kitchen",
  STAFF = "staff",
  MANAGEMENT = "management",
  CUSTOMERS = "customers",
  TABLE_PREFIX = "table",
  RESERVATION_PREFIX = "reservation",
}
