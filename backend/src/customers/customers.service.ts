import { Injectable } from '@nestjs/common';
import { toPage, type PaginationQuery } from '../common/pagination.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface CustomerRow {
  phone: string;
  name: string;
  wilayaId: number;
  wilayaFr: string;
  orders: number;
  delivered: number;
  spent: number;
  lastOrderAt: Date;
}

/**
 * Customers have no account. A customer is a phone number: everything ordered
 * with the same number belongs to one customer, named as in the latest order.
 */
@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: PaginationQuery & { search?: string }) {
    const match = query.search
      ? Prisma.sql`WHERE o."phone" LIKE ${`%${query.search.replace(/[\s+]/g, '')}%`}
          OR o."customerName" ILIKE ${`%${query.search}%`}`
      : Prisma.empty;
    const offset = (query.page - 1) * query.pageSize;

    const [{ total }] = await this.prisma.$queryRaw<{ total: number }[]>`
      SELECT count(DISTINCT o."phone")::int AS total FROM "orders" o ${match}`;

    const rows = await this.prisma.$queryRaw<CustomerRow[]>`
      SELECT c.*, w."nameFr" AS "wilayaFr"
      FROM (
        SELECT o."phone",
          (array_agg(o."customerName" ORDER BY o."createdAt" DESC, o."id" DESC))[1] AS "name",
          (array_agg(o."wilayaId" ORDER BY o."createdAt" DESC, o."id" DESC))[1] AS "wilayaId",
          count(*)::int AS "orders",
          (count(*) FILTER (WHERE o."status" = 'delivered'))::int AS "delivered",
          COALESCE(sum(o."total") FILTER (WHERE o."status" = 'delivered'), 0)::int AS "spent",
          max(o."createdAt") AS "lastOrderAt"
        FROM "orders" o ${match}
        GROUP BY o."phone"
      ) c
      JOIN "wilayas" w ON w."id" = c."wilayaId"
      ORDER BY c."lastOrderAt" DESC, c."phone"
      LIMIT ${query.pageSize} OFFSET ${offset}`;

    return toPage(rows, total, query);
  }
}
