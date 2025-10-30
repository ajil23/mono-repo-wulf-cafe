import { Router } from "express";
import { container } from "tsyringe";
import { PaymentController } from "../controllers/PaymentController";
import { bindController } from "../../../common/utils/controllerHelper";
import { authenticate, authorize } from "../../../middleware/StaffMiddleware";

const router = Router();
const paymentController = container.resolve(PaymentController);

// Public routes (for Xendit callbacks)
router.post(
  "/xendit/callback",
  bindController(paymentController, "handleXenditCallback")
);

router.post("/qris", bindController(paymentController, "initiateQRISPayment"));

router.post(
  "/gateway",
  bindController(paymentController, "initiateGatewayPayment")
);

// Payment initiation routes (staff authenticated)
router.post(
  "/cash",
  authenticate,
  authorize("ADMIN", "CASHIER"),
  bindController(paymentController, "processCashPayment")
);

// Payment querying routes
router.get(
  "/",
  authenticate,
  authorize("ADMIN", "HEADCHEF", "CHEF", "CASHIER"),
  bindController(paymentController, "getPaymentsWithFilters")
);

router.get(
  "/:id",
  authenticate,
  authorize("ADMIN", "HEADCHEF", "CHEF", "CASHIER"),
  bindController(paymentController, "getPaymentById")
);

router.get(
  "/order/:orderId",
  authenticate,
  authorize("ADMIN", "CASHIER", "WAITER"),
  bindController(paymentController, "getPaymentsByOrder")
);

export default router;
