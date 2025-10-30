import { inject, injectable } from "tsyringe";
import { BaseRepository } from "../../../common/BaseRepository";
import DatabaseService from "../../../config/db";
import {
  CreateIngredientDTO,
  IngredientSearchFiltersDTO,
  UpdateIngredientDTO,
} from "../dtos/InventoryDTOs";
import { Ingredient, Prisma } from "../../../../prisma/generated/prisma";

@injectable()
export class IngredientRepository extends BaseRepository {
  constructor(@inject(DatabaseService) databaseService: DatabaseService) {
    super(databaseService);
  }

  // ==================== CORE CRUD OPERATIONS ====================
  async create(
    data: CreateIngredientDTO,
    tx?: Prisma.TransactionClient
  ): Promise<Ingredient> {
    return await this.db(tx).ingredient.create({
      data: {
        name: data.name,
        unit: data.unit,
        currentStock: data.currentStock || 0,
        lowStockAlert: data.lowStockAlert || undefined,
      },
    });
  }

  async findById(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<Ingredient | null> {
    return await this.db(tx).ingredient.findUnique({
      where: { id, deletedAt: null },
    });
  }

  async findByIdWithUsage(
    id: number,
    tx?: Prisma.TransactionClient
  ): Promise<any | null> {
    return await this.db(tx).ingredient.findUnique({
      where: { id, deletedAt: null },
      include: {
        menuLinks: {
          include: {
            menuItem: {
              include: {
                category: true,
              },
            },
          },
        },
        _count: {
          select: { stockLogs: true },
        },
      },
    });
  }

  async findByName(
    name: string,
    tx?: Prisma.TransactionClient
  ): Promise<Ingredient | null> {
    return await this.db(tx).ingredient.findUnique({
      where: { name, deletedAt: null },
    });
  }

  async update(
    id: number,
    data: UpdateIngredientDTO,
    tx?: Prisma.TransactionClient
  ): Promise<Ingredient> {
    return await this.db(tx).ingredient.update({
      where: { id },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.unit && { unit: data.unit }),
        ...(data.lowStockAlert !== undefined && {
          lowStockAlert: data.lowStockAlert,
        }),
      },
    });
  }

  async updateStock(
    id: number,
    newStock: number,
    tx?: Prisma.TransactionClient
  ): Promise<Ingredient> {
    return await this.db(tx).ingredient.update({
      where: { id },
      data: { currentStock: newStock },
    });
  }

  async delete(id: number, tx?: Prisma.TransactionClient): Promise<void> {
    await this.db(tx).ingredient.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  // ==================== QUERY AND FILTERING ====================

  async findAll(tx?: Prisma.TransactionClient): Promise<Ingredient[]> {
    return await this.db(tx).ingredient.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
    });
  }

  async findAllWithPagination(
    page: number = 1,
    limit: number = 20,
    filters: IngredientSearchFiltersDTO = {},
    tx?: Prisma.TransactionClient
  ) {
    const offset = (page - 1) * limit;

    let whereClause: Prisma.IngredientWhereInput = { deletedAt: null };

    if (filters?.name) {
      whereClause.name = { contains: filters.name, mode: "insensitive" };
    }

    if (filters?.unit?.trim()) {
      whereClause.unit = { contains: filters.unit.trim(), mode: "insensitive" };
    }

    const stockFilter: Prisma.IntFilter = {};
    if (filters.minStock !== undefined) {
      stockFilter.gte = filters.minStock;
    }
    if (filters.maxStock !== undefined) {
      stockFilter.lte = filters.maxStock;
    }

    if (filters?.hasLowStockAlert !== undefined) {
      whereClause.lowStockAlert = filters.hasLowStockAlert
        ? { not: null }
        : null;
    }

    if (filters?.stockStatus) {
      switch (filters.stockStatus) {
        case "OUT_OF_STOCK":
          stockFilter.lte = 0;
          break;
        case "LOW_STOCK":
          whereClause.AND = [
            { lowStockAlert: { not: null } },
            { currentStock: { gt: 0 } },
            {
              currentStock: {
                lte: this.db(tx).ingredient.fields.lowStockAlert,
              },
            },
          ];
          break;
        case "AVAILABLE":
          whereClause.OR = [
            { lowStockAlert: null, currentStock: { gt: 0 } },
            {
              AND: [
                { lowStockAlert: { not: null } },
                {
                  currentStock: {
                    gt: this.db(tx).ingredient.fields.lowStockAlert,
                  },
                },
              ],
            },
          ];
          break;
      }
    }

    if (Object.keys(stockFilter).length > 0) {
      whereClause.currentStock = stockFilter;
    }

    const [ingredients, total] = await Promise.all([
      this.db(tx).ingredient.findMany({
        where: whereClause,
        include: {
          _count: {
            select: { menuLinks: true, stockLogs: true },
          },
        },
        skip: offset,
        take: limit,
        orderBy: { name: "asc" },
      }),
      this.db(tx).ingredient.count({
        where: whereClause,
      }),
    ]);

    return { data: ingredients, total };
  }

  async findByIds(
    ids: number[],
    tx?: Prisma.TransactionClient
  ): Promise<Ingredient[]> {
    return await this.db(tx).ingredient.findMany({
      where: { id: { in: ids }, deletedAt: null },
      orderBy: { name: "asc" },
    });
  }

  // ==================== STOCK STATUS QUERIES USING FIELD REFERENCES ====================

  async findLowStockIngredients(tx?: Prisma.TransactionClient): Promise<any[]> {
    return await this.db(tx).ingredient.findMany({
      where: {
        AND: [
          { deletedAt: null },
          { lowStockAlert: { not: null } },
          { currentStock: { gt: 0 } },
          {
            currentStock: { lte: this.db(tx).ingredient.fields.lowStockAlert },
          },
        ],
      },
      include: {
        menuLinks: {
          include: {
            menuItem: {
              include: {
                category: true,
              },
            },
          },
        },
      },
      orderBy: [{ currentStock: "asc" }, { name: "asc" }],
    });
  }

  async findOutOfStockIngredients(
    tx?: Prisma.TransactionClient
  ): Promise<Ingredient[]> {
    return await this.db(tx).ingredient.findMany({
      where: { currentStock: { lte: 0 }, deletedAt: null },
      orderBy: { name: "asc" },
    });
  }

  async findIngredientsWithoutAlert(
    tx?: Prisma.TransactionClient
  ): Promise<Ingredient[]> {
    return await this.db(tx).ingredient.findMany({
      where: { lowStockAlert: null, deletedAt: null },
      orderBy: { name: "asc" },
    });
  }

  // ==================== BUSINESS LOGIC QUERIES ====================

  async countUsageInMenuItems(
    ingredientId: number,
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    return await this.db(tx).menuItemIngredient.count({
      where: { ingredientId },
    });
  }

  async findUnusedIngredients(
    tx?: Prisma.TransactionClient
  ): Promise<Ingredient[]> {
    return await this.db(tx).ingredient.findMany({
      where: {
        menuLinks: { none: {} },
        deletedAt: null,
      },
      orderBy: { name: "asc" },
    });
  }

  // ==================== BATCH OPERATIONS ====================

  async batchCreate(
    ingredients: CreateIngredientDTO[],
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    const result = await this.db(tx).ingredient.createMany({
      data: ingredients.map((ing) => ({
        name: ing.name,
        unit: ing.unit,
        currentStock: ing.currentStock || 0,
        lowStockAlert: ing.lowStockAlert || undefined,
      })),
      skipDuplicates: true,
    });

    return result.count;
  }

  async batchUpdateStock(
    updates: { id: number; newStock: number }[],
    tx?: Prisma.TransactionClient
  ): Promise<void> {
    await Promise.all(
      updates.map((update) =>
        this.db(tx).ingredient.update({
          where: { id: update.id },
          data: { currentStock: update.newStock },
        })
      )
    );
  }
}
