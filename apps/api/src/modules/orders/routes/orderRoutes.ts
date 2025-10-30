import { Router } from "express";
import { container } from "tsyringe";
import { OrderController } from "../controllers/OrderController";
import { bindController } from "../../../common/utils/controllerHelper";
import { authenticate, authorize } from "../../../middleware/StaffMiddleware";
import { guestSessionGuard } from "../../../middleware/GuestSessionGuard";

const router = Router();
const orderController = container.resolve(OrderController);

// Public routes (customer-facing)
router.post("/qr", bindController(orderController, "createPendingOrderFromQR"));

router.post(
  "/walkin",
  bindController(orderController, "createPendingOrderFromWalkIn")
);

router.post(
  "/reservation",
  bindController(orderController, "createPendingOrderFromReservation")
);

router.get(
  "/tracking/:id",
  guestSessionGuard,
  bindController(orderController, "getOrderForTracking")
);

// Order management
router.get(
  "/",
  authenticate,
  authorize("ADMIN", "HEADCHEF", "CHEF", "WAITER", "CASHIER"),
  bindController(orderController, "getOrdersWithFilters")
);

router.get("/:id", bindController(orderController, "getOrderById"));

router.patch(
  "/:id/status",
  authenticate,
  authorize("ADMIN", "WAITER", "CASHIER"),
  bindController(orderController, "updateOrderStatus")
);

// Order cancellation
router.patch(
  "/:id/cancel",
  authenticate,
  authorize("ADMIN", "WAITER", "CASHIER"),
  bindController(orderController, "cancelOrder")
);

// Payment processing
router.post(
  "/:orderId/confirm-payment",
  authenticate,
  authorize("ADMIN", "CASHIER"),
  bindController(orderController, "confirmOrderPayment")
);

router.post(
  "/:orderId/payment-failed",
  authenticate,
  authorize("ADMIN", "CASHIER"),
  bindController(orderController, "handlePaymentFailure")
);

export default router;
