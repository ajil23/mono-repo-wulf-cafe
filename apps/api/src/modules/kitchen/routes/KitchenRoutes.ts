import { Router } from "express";
import { container } from "tsyringe";
import { KitchenController } from "../controllers/KitchenController";
import { bindController } from "../../../common/utils/controllerHelper";
import { authenticate, authorize } from "../../../middleware/StaffMiddleware";

const router = Router();
const kitchenController = container.resolve(KitchenController);

// kitchen dashboard and monitoring
router.get(
  "/dashboard",
  authenticate,
  authorize("ADMIN", "HEADCHEF", "CHEF"),
  bindController(kitchenController, "getKitchenDashboard")
);

router.get(
  "/active",
  authenticate,
  authorize("ADMIN", "HEADCHEF", "CHEF", "WAITER"),
  bindController(kitchenController, "getActiveTickets")
);

// ticket management
router.post(
  "/create",
  authenticate,
  authorize("ADMIN", "HEADCHEF", "CHEF", "WAITER", "CASHIER"),
  bindController(kitchenController, "createKitchenTicket")
);

router.delete(
  "/:orderId",
  authenticate,
  authorize("ADMIN", "HEADCHEF", "CHEF"),
  bindController(kitchenController, "removeKitchenTicket")
);

router.get(
  "/order/:orderId",
  authenticate,
  authorize("ADMIN", "HEADCHEF", "CHEF", "WAITER"),
  bindController(kitchenController, "getTicketByOrderId")
);

router.get(
  "/",
  authenticate,
  authorize("ADMIN", "HEADCHEF", "CHEF", "WAITER"),
  bindController(kitchenController, "getTicketsWithFilters")
);

// item management
router.post(
  "/item/ready",
  authenticate,
  authorize("HEADCHEF", "CHEF", "ADMIN"),
  bindController(kitchenController, "markOrderItemReady")
);

// status and analytics
router.get(
  "/table-status",
  authenticate,
  authorize("ADMIN", "HEADCHEF", "CHEF", "WAITER"),
  bindController(kitchenController, "getTableKitchenStatus")
);

// maintenance
router.post(
  "/maintenance",
  authenticate,
  authorize("ADMIN"),
  bindController(kitchenController, "performMaintenance")
);

export default router;
