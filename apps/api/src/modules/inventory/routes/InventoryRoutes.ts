import { Router } from "express";
import { container } from "tsyringe";
import { InventoryController } from "../controllers/InventoryController";
import { bindController } from "../../../common/utils/controllerHelper";
import { authenticate, authorize } from "../../../middleware/StaffMiddleware";

const router = Router();
const inventoryController = container.resolve(InventoryController);

// ===============================================
// INGREDIENT MANAGEMENT ROUTES
// Restricted to ADMIN, CHEF, and HEADCHEF for ingredient control
// ===============================================

// Basic CRUD operations for ingredients
router.get(
  "/ingredients",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(inventoryController, "getAllIngredients")
);

router.get(
  "/ingredients/:id",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(inventoryController, "getIngredientById")
);

// Detailed ingredient information with usage statistics
router.get(
  "/ingredients/:id/usage",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(inventoryController, "getIngredientWithUsage")
);

router.post(
  "/ingredients",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(inventoryController, "createIngredient")
);

router.put(
  "/ingredients/:id",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(inventoryController, "updateIngredient")
);

// Only ADMIN can delete ingredients to prevent accidental data loss
router.delete(
  "/ingredients/:id",
  authenticate,
  authorize("ADMIN"),
  bindController(inventoryController, "deleteIngredient")
);

// Batch operations for efficiency in ingredient management
router.post(
  "/batch/ingredients",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(inventoryController, "batchCreateIngredients")
);

// ===============================================
// STOCK STATUS AND MONITORING ROUTES
// Critical for kitchen operations - accessible to kitchen and management staff
// ===============================================

// Comprehensive stock status overview
router.get(
  "/status/ingredients",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF", "CASHIER"),
  bindController(inventoryController, "getAllIngredientsWithStatus")
);

// Low stock alerts - critical for proactive inventory management
router.get(
  "/alerts/low-stock",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF", "CASHIER"),
  bindController(inventoryController, "getLowStockAlerts")
);

// Out of stock monitoring - prevents order acceptance for unavailable items
router.get(
  "/status/out-of-stock",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF", "CASHIER"),
  bindController(inventoryController, "getOutOfStockIngredients")
);

// Unused ingredients identification - helps optimize inventory
router.get(
  "/status/unused",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(inventoryController, "getUnusedIngredients")
);

// ===============================================
// STOCK TRANSACTION ROUTES
// Track all stock movements for audit and analysis
// ===============================================

// Basic transaction operations
router.post(
  "/transactions",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(inventoryController, "createStockTransaction")
);

router.get(
  "/transactions",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF", "CASHIER"),
  bindController(inventoryController, "getAllTransactions")
);

router.get(
  "/transactions/:id",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF", "CASHIER"),
  bindController(inventoryController, "getTransactionById")
);

// Ingredient-specific transaction history
router.get(
  "/transactions/ingredient/:ingredientId",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF", "CASHIER"),
  bindController(inventoryController, "getTransactionsByIngredient")
);

// ===============================================
// STOCK ADJUSTMENT ROUTES
// Direct stock level management for corrections and updates
// ===============================================

// Individual stock adjustment
router.post(
  "/stock/adjust",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(inventoryController, "adjustStock")
);

// Bulk stock adjustments for efficiency
router.post(
  "/stock/bulk-adjust",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(inventoryController, "bulkAdjustStock")
);

// Bulk stock deduction - primarily used by order processing system
router.post(
  "/stock/bulk-deduct",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(inventoryController, "bulkDeductStock")
);

// ===============================================
// REPORTING AND ANALYTICS ROUTES
// Business intelligence and operational insights
// ===============================================

// Stock movement analysis for specific ingredients
router.get(
  "/reports/movement/:ingredientId",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF", "CASHIER"),
  bindController(inventoryController, "getStockMovementReport")
);

// Consumption patterns analysis - helps with ordering and planning
router.get(
  "/reports/consumption",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(inventoryController, "getConsumptionReport")
);

// Most consumed ingredients - valuable for inventory planning
router.get(
  "/reports/most-consumed",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(inventoryController, "getMostConsumedIngredients")
);

// Wastage tracking - cost control and efficiency analysis
router.get(
  "/reports/wastage",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(inventoryController, "getWastageReport")
);

// ===============================================
// INTEGRATION ROUTES
// Support cross-module communication for availability checks
// ===============================================

// Ingredient availability check - used by menu and order modules
router.post(
  "/availability/check",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF", "CASHIER", "WAITER"),
  bindController(inventoryController, "checkIngredientsAvailability")
);

export default router;
