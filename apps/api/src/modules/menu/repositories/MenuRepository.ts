import { inject, injectable } from "tsyringe";
import { MenuItem, Prisma } from "../../../../prisma/generated/prisma";
import { BaseRepository } from "../../../common/BaseRepository";
import DatabaseService from "../../../config/db";
import { CreateMenuItemDTO, MenuItemIngredientDTO } from "../dtos/MenuDTOs";

@injectable()
export class MenuRepository extends BaseRepository {
  constructor(@inject(DatabaseService) databaseService: DatabaseService) {
    super(databaseService);
  }

  // ==================== CORE CRUD OPERATIONS ====================

  async create(
    data: CreateMenuItemDTO,
    tx?: Prisma.TransactionClient
  ): Promise<MenuItem> {
    return await this.db(tx).menuItem.create({
      data: {
        name: data.name,
        price: data.price,
        sku: data.sku || undefined,
        description: data.description || undefined,
        categoryId: data.categoryId || undefined,
        image3dUrl: data.image3dUrl || undefined,
        estimatedPrepMinutes: data.estimatedPrepMinutes || undefined,
        videoUrl: data.videoUrl || undefined,
        nutrition: data.nutrition || undefined,
      },
      include: {
        category: true,
      },
    });
  }

  async findById(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<MenuItem | null> {
    return await this.db(tx).menuItem.findUnique({
      where: { id, deletedAt: null },
      include: {
        category: true,
      },
    });
  }

  async findByIdWithIngredients(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<any | null> {
    return await this.db(tx).menuItem.findUnique({
      where: { id, deletedAt: null },
      include: {
        category: true,
        ingredients: {
          include: {
            ingredient: true,
          },
        },
      },
    });
  }

  async findBySku(
    sku: string,
    tx?: Prisma.TransactionClient
  ): Promise<MenuItem | null> {
    return await this.db(tx).menuItem.findFirst({
      where: { sku, deletedAt: null },
      include: { category: true },
    });
  }

  async update(
    id: number,
    data: Partial<CreateMenuItemDTO>,
    tx?: Prisma.TransactionClient
  ): Promise<MenuItem> {
    return await this.db(tx).menuItem.update({
      where: { id },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.price !== undefined && { price: data.price }),
        ...(data.sku !== undefined && { sku: data.sku }),
        ...(data.description !== undefined && {
          description: data.description,
        }),
        ...(data.categoryId !== undefined && {
          category: { connect: { id: data.categoryId } },
        }),
        ...(data.image3dUrl !== undefined && { image3dUrl: data.image3dUrl }),
        ...(data.estimatedPrepMinutes !== undefined && {
          estimatedPrepMinutes: data.estimatedPrepMinutes,
        }),
        ...(data.videoUrl !== undefined && { videoUrl: data.videoUrl }),
        ...(data.nutrition !== undefined && {
          nutrition:
            data.nutrition === null
              ? Prisma.JsonNull
              : (data.nutrition as Prisma.InputJsonValue),
        }),
      },
      include: { category: true },
    });
  }

  async delete(id: number, tx?: Prisma.TransactionClient): Promise<void> {
    await this.db(tx).menuItem.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  // ==================== QUERY AND FILTERING ====================

  async findByCategorySlug(
    categorySlug: string,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    return await this.db(tx).menuItem.findMany({
      where: {
        category: { slug: categorySlug },
        deletedAt: null,
      },
      include: {
        category: true,
        ingredients: {
          include: {
            ingredient: true,
          },
        },
      },
      orderBy: { name: "asc" },
    });
  }

  async findByIdsWithIngredients(
    ids: number[],
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    return await this.db(tx).menuItem.findMany({
      where: { id: { in: ids }, deletedAt: null },
      include: {
        category: true,
        ingredients: {
          include: {
            ingredient: true,
          },
        },
      },
    });
  }

  async findAllWithPagination(
    page: number = 1,
    limit: number = 10,
    categoryId?: number,
    tx?: Prisma.TransactionClient
  ) {
    const offset = (page - 1) * limit;
    const whereClause: Prisma.MenuItemWhereInput = {
      deletedAt: null,
      ...(categoryId ? { categoryId } : {}),
    };

    const [menuItems, total] = await Promise.all([
      this.db(tx).menuItem.findMany({
        where: whereClause,
        include: {
          category: {
            where: { deletedAt: null },
          },
        },
        skip: offset,
        take: limit,
        orderBy: [{ category: { name: "asc" } }, { name: "asc" }],
      }),
      this.db(tx).menuItem.count({
        where: whereClause,
      }),
    ]);

    return { data: menuItems, total };
  }

  // ==================== DOMAIN-SPECIFIC INGREDIENT QUERIES ====================
  // These methods only focus on menu-ingredient relationships without cross-domain concerns

  async findByIngredientId(
    ingredientId: number,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    return await this.db(tx).menuItem.findMany({
      where: {
        deletedAt: null,
        ingredients: {
          some: {
            ingredientId,
            ingredient: {
              deletedAt: null,
            },
          },
        },
      },
      include: {
        category: {
          where: { deletedAt: null },
        },
        ingredients: {
          include: {
            ingredient: true,
          },
        },
      },
    });
  }

  async findMenuItemsByIngredientIds(
    ingredientIds: number[],
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    return await this.db(tx).menuItem.findMany({
      where: {
        ingredients: {
          some: {
            ingredientId: { in: ingredientIds },
            ingredient: { deletedAt: null },
          },
        },
      },
      include: {
        category: {
          where: { deletedAt: null },
        },
        ingredients: {
          include: {
            ingredient: true,
          },
        },
      },
    });
  }

  // ==================== CUSTOMER-FACING QUERIES ====================

  async searchMenuItems(
    query: string,
    categorySlug?: string,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    const whereClause: Prisma.MenuItemWhereInput = {
      deletedAt: null,
      name: { contains: query, mode: "insensitive" },
      ...(categorySlug && {
        category: { slug: categorySlug, deletedAt: null },
      }),
    };

    return await this.db(tx).menuItem.findMany({
      where: whereClause,
      include: {
        category: true,
        ingredients: {
          include: {
            ingredient: true,
          },
        },
      },
      orderBy: { name: "asc" },
    });
  }

  async findFeaturedItems(
    limit: number = 10,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    // Get most popular menu items based on order count
    // This query finds items with the highest number of completed orders
    const popularItems = await this.db(tx).orderItem.groupBy({
      by: ["menuItemId"],
      where: {
        // Only count completed/served orders for accurate popularity
        status: { in: ["READY", "SERVED"] },
      },
      _count: {
        menuItemId: true,
      },
      orderBy: {
        _count: {
          menuItemId: "desc",
        },
      },
      take: limit,
    });

    // If no orders yet, fallback to newest items
    if (popularItems.length === 0) {
      return await this.db(tx).menuItem.findMany({
        where: { deletedAt: null },
        include: {
          category: {
            where: { deletedAt: null },
          },
          ingredients: {
            include: {
              ingredient: true,
            },
          },
        },
        take: limit,
        orderBy: { createdAt: "desc" },
      });
    }

    // Get full menu item details for popular items
    const menuItemIds = popularItems.map((item) => item.menuItemId);
    const menuItems = await this.db(tx).menuItem.findMany({
      where: {
        id: { in: menuItemIds },
        deletedAt: null,
      },
      include: {
        category: {
          where: { deletedAt: null },
        },
        ingredients: {
          include: {
            ingredient: true,
          },
        },
      },
    });

    // Sort menu items by popularity order (maintain the order from groupBy)
    const sortedMenuItems = menuItemIds
      .map((id) => menuItems.find((item) => item.id === id))
      .filter((item) => item !== undefined);

    return sortedMenuItems;
  }

  async findByPriceRange(
    minPrice: number,
    maxPrice: number,
    categorySlug?: string,
    tx?: Prisma.TransactionClient
  ): Promise<any[]> {
    const whereClause: Prisma.MenuItemWhereInput = {
      price: { gte: minPrice, lte: maxPrice },
      ...(categorySlug && {
        category: { slug: categorySlug, deletedAt: null },
      }),
    };

    return await this.db(tx).menuItem.findMany({
      where: whereClause,
      include: {
        category: true,
        ingredients: {
          include: {
            ingredient: true,
          },
        },
      },
      orderBy: { price: "asc" },
    });
  }

  // ==================== BUSINESS LOGIC QUERIES ====================

  async countByCategory(
    categoryId: number,
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    return await this.db(tx).menuItem.count({
      where: { categoryId, deletedAt: null },
    });
  }

  async countPendingOrders(
    menuItemId: number,
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    return await this.db(tx).orderItem.count({
      where: {
        menuItemId,
        order: {
          status: { in: ["PENDING", "PREPARING"] },
        },
      },
    });
  }

  // ==================== INGREDIENT MANAGEMENT ====================

  async validateIngredientIds(
    ingredientIds: number[],
    tx?: Prisma.TransactionClient
  ): Promise<{ id: number }[]> {
    return await this.db(tx).ingredient.findMany({
      where: { id: { in: ingredientIds } },
      select: { id: true },
    });
  }

  async findIngredientRelation(
    menuItemId: number,
    ingredientId: number,
    tx?: Prisma.TransactionClient
  ): Promise<any | null> {
    return await this.db(tx).menuItemIngredient.findFirst({
      where: { menuItemId, ingredientId },
    });
  }

  async addIngredients(
    menuItemId: number,
    ingredients: MenuItemIngredientDTO[],
    tx?: Prisma.TransactionClient
  ): Promise<void> {
    await this.db(tx).menuItemIngredient.createMany({
      data: ingredients.map((ing) => ({
        menuItemId,
        ingredientId: ing.ingredientId,
        qty: ing.qty,
      })),
      skipDuplicates: true,
    });
  }

  async replaceIngredients(
    menuItemId: number,
    ingredients: MenuItemIngredientDTO[],
    tx?: Prisma.TransactionClient
  ): Promise<void> {
    // Remove all existing ingredients
    await this.db(tx).menuItemIngredient.deleteMany({
      where: { menuItemId },
    });

    // Add new ingredients if any
    if (ingredients.length > 0) {
      await this.addIngredients(menuItemId, ingredients, tx);
    }
  }

  async removeIngredient(
    menuItemId: number,
    ingredientId: number,
    tx?: Prisma.TransactionClient
  ): Promise<void> {
    await this.db(tx).menuItemIngredient.delete({
      where: {
        menuItemId_ingredientId: {
          menuItemId,
          ingredientId,
        },
      },
    });
  }
}
