import { Router } from "express";
import { container } from "tsyringe";
import { MenuController } from "../controllers/MenuController";
import { bindController } from "../../../common/utils/controllerHelper";
import { authenticate, authorize } from "../../../middleware/StaffMiddleware";

const router = Router();
const menuController = container.resolve(MenuController);

// ===============================================
// PUBLIC ROUTES - Customer-facing endpoints
// Flow: Customer scan QR → browse menu → select items → validate for order
// ===============================================

// Primary customer menu endpoint - called after QR scan
router.get("/customer", bindController(menuController, "getCustomerMenu"));

// Category browsing for customer navigation
router.get(
  "/customer/category/:categorySlug",
  bindController(menuController, "getMenuItemsByCategory")
);

// Item detail view for customer decision making
router.get(
  "/customer/item/:itemId",
  bindController(menuController, "getMenuItemDetailForCustomer")
);

// Pre-order validation - validate items availability before order creation
router.post(
  "/customer/validate",
  bindController(menuController, "validateItemsForOrder")
);

// Customer search functionality
router.get(
  "/customer/search",
  bindController(menuController, "searchMenuItems")
);

// Featured items for homepage/promotional display
router.get(
  "/customer/featured",
  bindController(menuController, "getFeaturedMenuItems")
);

// Price range filtering for customer budget considerations
router.get(
  "/customer/price-range",
  bindController(menuController, "getMenuItemsByPriceRange")
);

// Real-time availability checking for single items
router.get(
  "/customer/availability/:itemId",
  bindController(menuController, "checkSingleItemAvailability")
);

// ===============================================
// MENU CATEGORY MANAGEMENT ROUTES
// Restricted to ADMIN and CHEF roles for menu structure control
// ===============================================

// Category CRUD operations
router.get(
  "/categories",
  authenticate,
  authorize("ADMIN", "CHEF"),
  bindController(menuController, "getAllMenuCategories")
);

router.get(
  "/categories/:categoryId",
  authenticate,
  authorize("ADMIN", "CHEF"),
  bindController(menuController, "getMenuCategoryById")
);

router.post(
  "/categories",
  authenticate,
  authorize("ADMIN", "CHEF"),
  bindController(menuController, "createMenuCategory")
);

router.put(
  "/categories/:categoryId",
  authenticate,
  authorize("ADMIN", "CHEF"),
  bindController(menuController, "updateMenuCategory")
);

router.delete(
  "/categories/:categoryId",
  authenticate,
  authorize("ADMIN"),
  bindController(menuController, "deleteMenuCategory")
);

// ===============================================
// MENU ITEM MANAGEMENT ROUTES
// ADMIN and CHEF can manage items, HEADCHEF has full access
// ===============================================

// Menu item CRUD operations
router.get(
  "/items",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(menuController, "getAllMenuItems")
);

router.get(
  "/items/:itemId",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(menuController, "getMenuItemById")
);

// Detailed view with ingredients for management interface
router.get(
  "/items/:itemId/detail",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(menuController, "getMenuItemDetail")
);

router.post(
  "/items",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(menuController, "createMenuItem")
);

router.put(
  "/items/:itemId",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(menuController, "updateMenuItem")
);

// Only ADMIN can delete items to prevent accidental deletions
router.delete(
  "/items/:itemId",
  authenticate,
  authorize("ADMIN"),
  bindController(menuController, "deleteMenuItem")
);

// ===============================================
// INGREDIENT MANAGEMENT FOR MENU ITEMS
// Critical for kitchen operations and inventory management
// ===============================================

// Ingredient relationship management - essential for recipe control
router.post(
  "/items/:itemId/ingredients",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(menuController, "addMenuItemIngredients")
);

router.put(
  "/items/:itemId/ingredients",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(menuController, "updateMenuItemIngredients")
);

router.delete(
  "/items/:itemId/ingredients/:ingredientId",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF"),
  bindController(menuController, "removeMenuItemIngredient")
);

// ===============================================
// OPERATIONAL AND MONITORING ROUTES
// Support kitchen operations and inventory alerts
// ===============================================

// Low stock monitoring - critical for kitchen operations
// Accessible to all kitchen staff for operational awareness
router.get(
  "/status/low-stock",
  authenticate,
  authorize("ADMIN", "CHEF", "HEADCHEF", "WAITER"),
  bindController(menuController, "getMenuItemsWithLowStock")
);

export default router;
