import { Prisma } from "../../prisma/generated/prisma";
import DatabaseService from "../config/db";

export abstract class BaseRepository {
  constructor(protected readonly databaseService: DatabaseService) {}

  protected db(tx?: Prisma.TransactionClient) {
    return tx ?? this.databaseService.getPrismaClient();
  }
}
