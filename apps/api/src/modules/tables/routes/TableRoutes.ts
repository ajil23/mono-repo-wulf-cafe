import { Router } from "express";
import { container } from "tsyringe";
import { TableController } from "../controllers/TableController";
import { bindController } from "../../../common/utils/controllerHelper";
import { authenticate, authorize } from "../../../middleware/StaffMiddleware";

const router = Router();
const tableController = container.resolve(TableController);

// public routes
router.get(
  "/scan/:qrCodeString",
  bindController(tableController, "scanQRCode")
);
router.get("/avalaible", bindController(tableController, "getAvailableTables"));

// table management
router.get(
  "/",
  authenticate,
  authorize("ADMIN", "HEADCHEF", "CHEF", "WAITER", "CASHIER"),
  bindController(tableController, "getAllTables")
);

router.get(
  "/:tableId",
  authenticate,
  authorize("ADMIN", "HEADCHEF", "CHEF", "WAITER", "CASHIER"),
  bindController(tableController, "getTableById")
);

router.post(
  "/create",
  authenticate,
  authorize("ADMIN"),
  bindController(tableController, "createTableOnly")
);

router.post(
  "/createTableQR",
  authenticate,
  authorize("ADMIN"),
  bindController(tableController, "createTableWithQRCode")
);

router.get(
  "/status/:status",
  authenticate,
  authorize("ADMIN", "HEADCHEF", "CHEF", "WAITER", "CASHIER"),
  bindController(tableController, "getTablesByStatus")
);

router.put(
  "/:tableId",
  authenticate,
  authorize("ADMIN"),
  bindController(tableController, "updateTable")
);

router.delete(
  "/:tableId",
  authenticate,
  authorize("ADMIN"),
  bindController(tableController, "deleteTable")
);

router.post(
  "/cleanup/batch",
  authenticate,
  authorize("ADMIN", "HEADCHEF", "CHEF", "WAITER", "CASHIER"),
  bindController(tableController, "cleanupTables")
);

// qr management
router.post(
  "/assignQR",
  authenticate,
  authorize("ADMIN"),
  bindController(tableController, "assignQRCodeToTable")
);

router.delete(
  "/:tableId/qr",
  authenticate,
  authorize("ADMIN"),
  bindController(tableController, "unassignQRCodeFromTable")
);

router.get(
  "/qr/unassigned",
  authenticate,
  authorize("ADMIN"),
  bindController(tableController, "getUnassignedQRCodes")
);

router.get(
  "/qr/all",
  authenticate,
  authorize("ADMIN"),
  bindController(tableController, "getAllQRCodes")
);

router.post(
  "/qr/batch-create",
  authenticate,
  authorize("ADMIN"),
  bindController(tableController, "batchCreateQRCodes")
);

router.post(
  "/qr/:qrCodeId/regenerate",
  authenticate,
  authorize("ADMIN"),
  bindController(tableController, "regenerateQRCodeImage")
);

export default router;
