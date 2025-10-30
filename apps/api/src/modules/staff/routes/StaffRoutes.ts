import { Router } from "express";
import { container } from "tsyringe";
import { StaffController } from "../controllers/StaffController";
import { bindController } from "../../../common/utils/controllerHelper";
import { authenticate, authorize } from "../../../middleware/StaffMiddleware";

const router = Router();
const staffController = container.resolve(StaffController);

router.post("/register", bindController(staffController, "createStaff"));
router.post("/login", bindController(staffController, "authenticateStaff"));

router.get(
  "/get",
  authenticate,
  bindController(staffController, "getStaffList")
);

router.post("/refresh", bindController(staffController, "refreshToken"));
router.post("/logout", authenticate, bindController(staffController, "logout"));
router.post(
  "/changePassword",
  authenticate,
  bindController(staffController, "changePassword")
);
router.put(
  "/update/:id",
  authenticate,
  authorize("ADMIN"),
  bindController(staffController, "updateStaff")
);

router.delete(
  "/delete/:id",
  authenticate,
  authorize("ADMIN"),
  bindController(staffController, "delete")
);

export default router;
