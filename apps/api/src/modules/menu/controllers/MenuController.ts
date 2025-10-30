import { inject, injectable } from "tsyringe";
import { MenuCategoryService } from "../services/MenuCategoryService";
import { MenuItemService } from "../services/MenuItemService";
import { CustomerMenuService } from "../services/CustomerMenuService";
import { MenuInventoryIntegrationService } from "../services/MenuInventoryIntegrationService";
import { NextFunction, Request, Response } from "express";
import {
  CreateMenuCategoryDTO,
  CreateMenuItemDTO,
  MenuItemIngredientDTO,
} from "../dtos/MenuDTOs";
import logger from "../../../common/utils/logger";

@injectable()
export class MenuController {
  constructor(
    @inject(MenuCategoryService)
    private menuCategoryService: MenuCategoryService,
    @inject(MenuItemService) private menuItemService: MenuItemService,
    @inject(CustomerMenuService)
    private customerMenuService: CustomerMenuService,
    @inject(MenuInventoryIntegrationService)
    private menuInventoryIntegrationService: MenuInventoryIntegrationService
  ) {}

  // ===============================================
  // CUSTOMER-FACING ENDPOINTS
  // ===============================================

  /**
   * GET /api/menu/customer - Get all menu categories with items for customer
   */
  async getCustomerMenu(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await this.customerMenuService.getCustomerMenu();
      logger.info(`Customer menu retrieved successfully`, {
        categoriesCount: result.length,
      });

      return res.status(200).json({
        message: "Menu retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/menu/customer/category/:categorySlug - Get menu items by category
   */
  async getMenuItemsByCategory(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { categorySlug } = req.params;

      const result = await this.customerMenuService.getMenuItemsByCategory(
        categorySlug
      );
      logger.info(`Menu items by category retrieved`, {
        categorySlug,
        itemsCount: result.length,
      });

      return res.status(200).json({
        message: `Menu items for category ${categorySlug} retrieved successfully`,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/menu/customer/item/:itemId - Get menu item detail for customer
   */
  async getMenuItemDetailForCustomer(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { itemId } = req.params;

      const result =
        await this.customerMenuService.getMenuItemDetailForCustomer(
          Number(itemId)
        );
      logger.info(`Customer menu item detail retrieved`, { itemId });

      return res.status(200).json({
        message: "Menu item detail retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/menu/customer/validate - Validate items for order
   */
  async validateItemsForOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const { itemIds } = req.body;

      const result =
        await this.menuInventoryIntegrationService.validateItemsForOrder(
          itemIds
        );
      logger.info(`Items validated for order`, {
        totalItems: itemIds.length,
        availableCount: result.availableItems.length,
        unavailableCount: result.unavailableItems.length,
      });

      return res.status(200).json({
        message: "Items validation completed",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/menu/customer/search - Search menu items
   */
  async searchMenuItems(req: Request, res: Response, next: NextFunction) {
    try {
      const { query, categorySlug } = req.query;

      const result = await this.customerMenuService.searchMenuItems(
        query as string,
        categorySlug as string
      );
      logger.info(`Menu search completed`, {
        query,
        categorySlug,
        resultsCount: result.length,
      });

      return res.status(200).json({
        message: "Menu search completed successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/menu/customer/featured - Get featured menu items
   */
  async getFeaturedMenuItems(req: Request, res: Response, next: NextFunction) {
    try {
      const limit = req.query.limit ? Number(req.query.limit) : 10;

      const result = await this.customerMenuService.getFeaturedMenuItems(limit);
      logger.info(`Featured menu items retrieved`, { count: result.length });

      return res.status(200).json({
        message: "Featured menu items retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/menu/customer/price-range - Get menu items by price range
   */
  async getMenuItemsByPriceRange(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { minPrice, maxPrice, categorySlug } = req.query;

      const result = await this.customerMenuService.getMenuItemsByPriceRange(
        Number(minPrice),
        Number(maxPrice),
        categorySlug as string
      );

      logger.info(`Menu items by price range retrieved`, {
        minPrice,
        maxPrice,
        categorySlug,
        count: result.length,
      });

      return res.status(200).json({
        message: "Menu items by price range retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/menu/customer/availability/:itemId - Check single item availability
   */
  async checkSingleItemAvailability(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { itemId } = req.params;

      const result =
        await this.menuInventoryIntegrationService.checkSingleItemAvailability(
          Number(itemId)
        );
      logger.info(`Single item availability checked`, {
        itemId,
        isAvailable: result.isAvailable,
      });

      return res.status(200).json({
        message: "Item availability checked successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // MENU CATEGORY MANAGEMENT ENDPOINTS
  // ===============================================

  /**
   * POST /api/menu/categories - Create menu category
   */
  async createMenuCategory(req: Request, res: Response, next: NextFunction) {
    try {
      const data: CreateMenuCategoryDTO = req.body;

      const result = await this.menuCategoryService.createMenuCategory(data);
      logger.info(`Menu category created successfully`, {
        categoryId: result.id,
      });

      return res.status(201).json({
        message: "Menu category created successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/menu/categories - Get all menu categories
   */
  async getAllMenuCategories(req: Request, res: Response, next: NextFunction) {
    try {
      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;

      const result = await this.menuCategoryService.getAllMenuCategories(
        page,
        limit
      );
      logger.info(`All menu categories retrieved successfully`, {
        count: result.data.length,
      });

      return res.status(200).json({
        message: "Menu categories retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/menu/categories/:categoryId - Get menu category by ID
   */
  async getMenuCategoryById(req: Request, res: Response, next: NextFunction) {
    try {
      const { categoryId } = req.params;

      const result = await this.menuCategoryService.getMenuCategoryById(
        Number(categoryId)
      );
      logger.info(`Menu category retrieved`, { categoryId });

      return res.status(200).json({
        message: "Menu category retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/menu/categories/:categoryId - Update menu category
   */
  async updateMenuCategory(req: Request, res: Response, next: NextFunction) {
    try {
      const { categoryId } = req.params;
      const data: Partial<CreateMenuCategoryDTO> = req.body;

      const result = await this.menuCategoryService.updateMenuCategory(
        Number(categoryId),
        data
      );
      logger.info(`Menu category updated`, {
        categoryId,
        updates: Object.keys(data),
      });

      return res.status(200).json({
        message: "Menu category updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/menu/categories/:categoryId - Delete menu category
   */
  async deleteMenuCategory(req: Request, res: Response, next: NextFunction) {
    try {
      const { categoryId } = req.params;

      await this.menuCategoryService.deleteMenuCategory(Number(categoryId));
      logger.info(`Menu category deleted`, { categoryId });

      return res.status(200).json({
        message: "Menu category deleted successfully",
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // MENU ITEM MANAGEMENT ENDPOINTS
  // ===============================================

  /**
   * POST /api/menu/items - Create menu item
   */
  async createMenuItem(req: Request, res: Response, next: NextFunction) {
    try {
      const data: CreateMenuItemDTO = req.body;

      const result = await this.menuItemService.createMenuItem(data);
      logger.info(`Menu item created successfully`, { itemId: result.id });

      return res.status(201).json({
        message: "Menu item created successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/menu/items - Get all menu items
   */
  async getAllMenuItems(req: Request, res: Response, next: NextFunction) {
    try {
      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      const categoryId = req.query.categoryId
        ? Number(req.query.categoryId)
        : undefined;

      const result = await this.menuItemService.getAllMenuItems(
        page,
        limit,
        categoryId
      );
      logger.info(`All menu items retrieved successfully`, {
        count: result.data.length,
        categoryFilter: categoryId,
      });

      return res.status(200).json({
        message: "Menu items retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/menu/items/:itemId - Get menu item by ID
   */
  async getMenuItemById(req: Request, res: Response, next: NextFunction) {
    try {
      const { itemId } = req.params;

      const result = await this.menuItemService.getMenuItemById(Number(itemId));
      logger.info(`Menu item retrieved`, { itemId });

      return res.status(200).json({
        message: "Menu item retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/menu/items/:itemId/detail - Get menu item detail with ingredients
   */
  async getMenuItemDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const { itemId } = req.params;

      const result = await this.menuItemService.getMenuItemDetail(
        Number(itemId)
      );
      logger.info(`Menu item detail retrieved`, { itemId });

      return res.status(200).json({
        message: "Menu item detail retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/menu/items/:itemId - Update menu item
   */
  async updateMenuItem(req: Request, res: Response, next: NextFunction) {
    try {
      const { itemId } = req.params;
      const data: Partial<CreateMenuItemDTO> = req.body;

      const result = await this.menuItemService.updateMenuItem(
        Number(itemId),
        data
      );
      logger.info(`Menu item updated`, { itemId, updates: Object.keys(data) });

      return res.status(200).json({
        message: "Menu item updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/menu/items/:itemId - Delete menu item
   */
  async deleteMenuItem(req: Request, res: Response, next: NextFunction) {
    try {
      const { itemId } = req.params;

      await this.menuItemService.deleteMenuItem(Number(itemId));
      logger.info(`Menu item deleted`, { itemId });

      return res.status(200).json({
        message: "Menu item deleted successfully",
      });
    } catch (error) {
      next(error);
    }
  }

  // ===============================================
  // MENU ITEM INGREDIENT MANAGEMENT
  // ===============================================

  /**
   * POST /api/menu/items/:itemId/ingredients - Add ingredients to menu item
   */
  async addMenuItemIngredients(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { itemId } = req.params;
      const { ingredients }: { ingredients: MenuItemIngredientDTO[] } =
        req.body;

      const result = await this.menuItemService.addMenuItemIngredients(
        Number(itemId),
        ingredients
      );
      logger.info(`Ingredients added to menu item`, {
        itemId,
        ingredientCount: ingredients.length,
      });

      return res.status(200).json({
        message: "Ingredients added to menu item successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/menu/items/:itemId/ingredients - Update menu item ingredients
   */
  async updateMenuItemIngredients(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { itemId } = req.params;
      const { ingredients }: { ingredients: MenuItemIngredientDTO[] } =
        req.body;

      const result = await this.menuItemService.updateMenuItemIngredients(
        Number(itemId),
        ingredients
      );
      logger.info(`Menu item ingredients updated`, {
        itemId,
        ingredientCount: ingredients.length,
      });

      return res.status(200).json({
        message: "Menu item ingredients updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/menu/items/:itemId/ingredients/:ingredientId - Remove ingredient from menu item
   */
  async removeMenuItemIngredient(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const { itemId, ingredientId } = req.params;

      await this.menuItemService.removeMenuItemIngredient(
        Number(itemId),
        Number(ingredientId)
      );
      logger.info(`Ingredient removed from menu item`, {
        itemId,
        ingredientId,
      });

      return res.status(200).json({
        message: "Ingredient removed from menu item successfully",
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/menu/items/low-stock - Get menu items with low stock ingredients
   */
  async getMenuItemsWithLowStock(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const result =
        await this.menuInventoryIntegrationService.getMenuItemsAffectedByLowStock();
      logger.info(`Menu items with low stock retrieved`, {
        count: result.length,
      });

      return res.status(200).json({
        message: "Menu items with low stock retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}
