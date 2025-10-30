import { inject, injectable } from "tsyringe";
import { MenuCategoryRepository } from "../repositories/MenuCategoryRepository";
import { MenuRepository } from "../repositories/MenuRepository";
import { MenuMapper } from "../mappers/MenuMapper";
import {
  CreateMenuCategoryDTO,
  MenuCategoryResponseDTO,
} from "../dtos/MenuDTOs";
import DatabaseService from "../../../config/db";
import {
  ConflictError,
  NotFoundError,
  BusinessLogicError,
  ValidationError,
} from "../../../common/errors";

@injectable()
export class MenuCategoryService {
  constructor(
    @inject(DatabaseService) private databaseService: DatabaseService,
    @inject(MenuCategoryRepository)
    private menuCategoryRepository: MenuCategoryRepository,
    @inject(MenuRepository) private menuRepository: MenuRepository
  ) {}

  // ===============================================
  // CORE CATEGORY MANAGEMENT
  // ===============================================

  async createMenuCategory(
    data: CreateMenuCategoryDTO
  ): Promise<MenuCategoryResponseDTO> {
    return await this.databaseService.transaction(async (tx) => {
      // Business rule validation using built-in JavaScript capabilities
      if (!data.name?.trim()) {
        throw new ValidationError(
          "Category name is required and cannot be empty"
        );
      }

      if (!data.slug?.trim()) {
        throw new ValidationError(
          "Category slug is required and cannot be empty"
        );
      }

      // Validate unique slug
      const existingCategory = await this.menuCategoryRepository.findBySlug(
        data.slug.trim(),
        tx
      );
      if (existingCategory) {
        throw new ConflictError(
          `Category with slug '${data.slug}' already exists`
        );
      }

      const category = await this.menuCategoryRepository.create(
        {
          name: data.name.trim(),
          slug: data.slug.trim(),
        },
        tx
      );
      return MenuMapper.toMenuCategoryResponseDTO(category);
    });
  }

  async getAllMenuCategories(page: number = 1, limit: number = 10) {
    const result = await this.menuCategoryRepository.findAllWithPagination(
      page,
      limit
    );
    const categories = MenuMapper.toMenuCategoryResponseDTOs(result.data);

    return {
      data: categories,
      total: result.total,
      page,
      limit,
      totalPages: Math.ceil(result.total / limit),
      hasNext: page < Math.ceil(result.total / limit),
      hasPrev: page > 1,
    };
  }

  async getMenuCategoryById(
    categoryId: number
  ): Promise<MenuCategoryResponseDTO> {
    const category = await this.menuCategoryRepository.findById(categoryId);
    if (!category) throw new NotFoundError("Menu Category", categoryId);

    return MenuMapper.toMenuCategoryResponseDTO(category);
  }

  async updateMenuCategory(
    categoryId: number,
    data: Partial<CreateMenuCategoryDTO>
  ): Promise<MenuCategoryResponseDTO> {
    return await this.databaseService.transaction(async (tx) => {
      const existingCategory = await this.menuCategoryRepository.findById(
        categoryId,
        tx
      );
      if (!existingCategory)
        throw new NotFoundError("Menu Category", categoryId);

      if (data.name !== undefined && !data.name?.trim()) {
        throw new ValidationError("Category name cannot be empty");
      }

      if (data.slug !== undefined && !data.slug?.trim()) {
        throw new ValidationError("Category slug cannot be empty");
      }

      if (data.slug && data.slug.trim() !== existingCategory.slug) {
        const slugExists = await this.menuCategoryRepository.findBySlug(
          data.slug.trim(),
          tx
        );
        if (slugExists) {
          throw new ConflictError(
            `Category with slug '${data.slug}' already exists`
          );
        }
      }

      // Clean data before update
      const cleanData: Partial<CreateMenuCategoryDTO> = {};
      if (data.name) cleanData.name = data.name.trim();
      if (data.slug) cleanData.slug = data.slug.trim();

      const updatedCategory = await this.menuCategoryRepository.update(
        categoryId,
        cleanData,
        tx
      );
      return MenuMapper.toMenuCategoryResponseDTO(updatedCategory);
    });
  }

  async deleteMenuCategory(categoryId: number): Promise<void> {
    await this.databaseService.transaction(async (tx) => {
      const category = await this.menuCategoryRepository.findById(
        categoryId,
        tx
      );
      if (!category) throw new NotFoundError("Menu Category", categoryId);

      const itemsCount = await this.menuRepository.countByCategory(
        categoryId,
        tx
      );
      if (itemsCount > 0) {
        throw new BusinessLogicError(
          `Cannot delete category with ${itemsCount} menu items. Move or delete items first.`
        );
      }

      await this.menuCategoryRepository.delete(categoryId, tx);
    });
  }

  // ===============================================
  // HELPER & INTEGRATION METHODS
  // ===============================================

  // Helper method for other services - no events
  async getCategoryBySlug(slug: string): Promise<MenuCategoryResponseDTO> {
    if (!slug?.trim()) {
      throw new ValidationError("Category slug is required");
    }

    const category = await this.menuCategoryRepository.findBySlug(slug.trim());
    if (!category) throw new NotFoundError("Menu Category", slug);

    return MenuMapper.toMenuCategoryResponseDTO(category);
  }

  // Helper method for other services - no events
  async getAllCategoriesSimple(): Promise<MenuCategoryResponseDTO[]> {
    const categories = await this.menuCategoryRepository.findAll();
    return MenuMapper.toMenuCategoryResponseDTOs(categories);
  }
}
