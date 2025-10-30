import { Router } from "express";
import { container } from "tsyringe";
import { ReservationController } from "../controllers/ReservationController";
import { bindController } from "../../../common/utils/controllerHelper";
import { authenticate, authorize } from "../../../middleware/StaffMiddleware";

const router = Router();
const reservationController = container.resolve(ReservationController);

// public routes - for customers to make reservations

router.post(
  "/",
  bindController(reservationController, "createReservationWithOrder")
);

router.get(
  "/availability",
  bindController(reservationController, "checkAvailability")
);

// reservation management routes - for staff
router.get(
  "/list",
  authenticate,
  authorize("ADMIN", "WAITER", "CASHIER"),
  bindController(reservationController, "getReservationsWithFilters")
);

router.get(
  "/:reservationId",
  authenticate,
  authorize("ADMIN", "WAITER", "CASHIER"),
  bindController(reservationController, "getReservationById")
);

router.put(
  "/:reservationId",
  authenticate,
  authorize("ADMIN"),
  bindController(reservationController, "updateReservation")
);

router.put(
  "/:reservationId/status",
  authenticate,
  authorize("ADMIN", "WAITER"),
  bindController(reservationController, "updateReservationStatus")
);

router.put(
  "/modify",
  authenticate,
  authorize("ADMIN"),
  bindController(reservationController, "modifyReservation")
);

router.put(
  "/:reservationId/confirm",
  authenticate,
  authorize("ADMIN", "WAITER"),
  bindController(reservationController, "confirmReservationArrival")
);

router.put(
  "/cancel",
  authenticate,
  authorize("ADMIN"),
  bindController(reservationController, "cancelReservation")
);

router.get(
  "/dashboard",
  authenticate,
  authorize("ADMIN"),
  bindController(reservationController, "getDashboard")
);

export default router;
