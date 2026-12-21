import { Injectable, NotFoundException } from '@nestjs/common';
import { TIME_ZONE, type DayRangeQuery } from '../common/dates.js';
import { toPage, toSkipTake } from '../common/pagination.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateTransactionDto,
  SalesQuery,
  TransactionListQuery,
  UpdateTransactionDto,
} from './finance.schema.js';

const asDate = (day: string) => new Date(`${day}T00:00:00Z`);
const dayOf = (date: Date) => date.toISOString().slice(0, 10);

const toDto = <T extends { date: Date }>(row: T) => ({
  ...row,
  date: dayOf(row.date),
});

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: TransactionListQuery) {
    const where: Prisma.TransactionWhereInput = {
      ...(query.type ? { type: query.type } : {}),
      ...(query.from || query.to
        ? {
            date: {
              ...(query.from ? { gte: asDate(query.from) } : {}),
              ...(query.to ? { lte: asDate(query.to) } : {}),
            },
          }
        : {}),
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.transaction.count({ where }),
      this.prisma.transaction.findMany({
        where,
        ...toSkipTake(query),
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
      }),
    ]);
    return toPage(rows.map(toDto), total, query);
  }

  /** The orders delivered in the period, one line each, newest first. */
  async sales(query: SalesQuery) {
    const { from, to } = query;
    const where = Prisma.sql`o."status" = 'delivered' AND o."deliveredAt" IS NOT NULL
      ${from ? Prisma.sql`AND (o."deliveredAt" AT TIME ZONE ${TIME_ZONE})::date >= ${from}::date` : Prisma.empty}
      ${to ? Prisma.sql`AND (o."deliveredAt" AT TIME ZONE ${TIME_ZONE})::date <= ${to}::date` : Prisma.empty}`;
    const { skip, take } = toSkipTake(query);
    const [[{ count }], rows] = await Promise.all([
      this.prisma.$queryRaw<{ count: number }[]>`
        SELECT count(*)::int AS "count" FROM "orders" o WHERE ${where}`,
      this.prisma.$queryRaw<
        {
          id: number;
          customerName: string;
          deliveredAt: Date;
          revenue: number;
          deliveryFee: number;
          costOfGoods: number;
        }[]
      >`
        SELECT o."id", o."customerName", o."deliveredAt",
          (o."subtotal" - o."discount")::int AS "revenue",
          o."deliveryFee"::int AS "deliveryFee",
          COALESCE((SELECT sum(i."unitCost" * i."quantity") FROM "order_items" i WHERE i."orderId" = o."id"), 0)::int AS "costOfGoods"
        FROM "orders" o
        WHERE ${where}
        ORDER BY o."deliveredAt" DESC, o."id" DESC
        LIMIT ${take} OFFSET ${skip}`,
    ]);
    return toPage(
      rows.map((r) => ({
        ...r,
        deliveredAt: dayOf(r.deliveredAt),
        profit: r.revenue - r.costOfGoods,
      })),
      count,
      query,
    );
  }

  async create(dto: CreateTransactionDto) {
    const row = await this.prisma.transaction.create({
      data: { ...dto, date: asDate(dto.date) },
    });
    return toDto(row);
  }

  async update(id: number, dto: UpdateTransactionDto) {
    await this.assertExists(id);
    const row = await this.prisma.transaction.update({
      where: { id },
      data: { ...dto, ...(dto.date ? { date: asDate(dto.date) } : {}) },
    });
    return toDto(row);
  }

  async remove(id: number) {
    await this.assertExists(id);
    await this.prisma.transaction.delete({ where: { id } });
  }

  /**
   * Profit of a period (no period = everything).
   *
   * - revenue and cost of goods: orders delivered in the period (a returned
   *   order is not a sale), cost from the purchase price copied on each line.
   *   Revenue is what the clothes were paid: a coupon discount is taken off.
   * - delivery fees are shown but left out of the profit: the customer pays
   *   them for the delivery company.
   * - other income and expenses: the transactions dated in the period.
   */
  async summary({ from, to }: DayRangeQuery) {
    const delivered = (column: string) =>
      Prisma.sql`${Prisma.raw(column)} IS NOT NULL
        ${from ? Prisma.sql`AND (${Prisma.raw(column)} AT TIME ZONE ${TIME_ZONE})::date >= ${from}::date` : Prisma.empty}
        ${to ? Prisma.sql`AND (${Prisma.raw(column)} AT TIME ZONE ${TIME_ZONE})::date <= ${to}::date` : Prisma.empty}`;

    const [sales] = await this.prisma.$queryRaw<
      { orders: number; revenue: number; deliveryFees: number; costOfGoods: number }[]
    >`
      SELECT
        count(*)::int AS "orders",
        COALESCE(sum(o."subtotal" - o."discount"), 0)::int AS "revenue",
        COALESCE(sum(o."deliveryFee"), 0)::int AS "deliveryFees",
        COALESCE(sum((SELECT sum(i."unitCost" * i."quantity") FROM "order_items" i WHERE i."orderId" = o."id")), 0)::int AS "costOfGoods"
      FROM "orders" o
      WHERE o."status" = 'delivered' AND ${delivered('o."deliveredAt"')}`;

    const dateWhere: Prisma.TransactionWhereInput =
      from || to
        ? {
            date: {
              ...(from ? { gte: asDate(from) } : {}),
              ...(to ? { lte: asDate(to) } : {}),
            },
          }
        : {};
    const groups = await this.prisma.transaction.groupBy({
      by: ['type', 'category'],
      where: dateWhere,
      _sum: { amount: true },
      orderBy: { _sum: { amount: 'desc' } },
    });

    const sum = (type: 'income' | 'expense') =>
      groups
        .filter((g) => g.type === type)
        .reduce((total, g) => total + (g._sum.amount ?? 0), 0);
    const otherIncome = sum('income');
    const expenses = sum('expense');

    return {
      from: from ?? null,
      to: to ?? null,
      deliveredOrders: sales.orders,
      revenue: sales.revenue,
      costOfGoods: sales.costOfGoods,
      grossProfit: sales.revenue - sales.costOfGoods,
      deliveryFees: sales.deliveryFees,
      otherIncome,
      expenses,
      profit: sales.revenue - sales.costOfGoods + otherIncome - expenses,
      expensesByCategory: groups
        .filter((g) => g.type === 'expense')
        .map((g) => ({ category: g.category, amount: g._sum.amount ?? 0 })),
    };
  }

  private async assertExists(id: number) {
    const found = await this.prisma.transaction.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!found) throw new NotFoundException(`Transaction ${id} not found`);
  }
}
