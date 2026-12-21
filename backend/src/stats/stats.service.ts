import { Injectable } from '@nestjs/common';
import { addDays, TIME_ZONE, today, type DayRangeQuery } from '../common/dates.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const DEFAULT_DAYS = 30;
const STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'returned'] as const;

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Orders placed in a period (default: the last 30 days). Cancelled and
   * returned orders are counted by status but left out of the money figures.
   */
  async overview(query: DayRangeQuery) {
    const to = query.to ?? today();
    const from = query.from ?? addDays(to, -(DEFAULT_DAYS - 1));
    const placed = Prisma.sql`(o."createdAt" AT TIME ZONE ${TIME_ZONE})::date BETWEEN ${from}::date AND ${to}::date`;
    const kept = Prisma.sql`o."status" NOT IN ('cancelled', 'returned')`;

    const [byStatus, totals, daily, topProducts, topWilayas, pending] =
      await Promise.all([
        this.prisma.$queryRaw<{ status: string; count: number }[]>`
          SELECT o."status"::text AS "status", count(*)::int AS "count"
          FROM "orders" o WHERE ${placed} GROUP BY o."status"`,
        this.prisma.$queryRaw<{ orders: number; revenue: number }[]>`
          SELECT count(*)::int AS "orders", COALESCE(sum(o."total"), 0)::int AS "revenue"
          FROM "orders" o WHERE ${placed} AND ${kept}`,
        this.prisma.$queryRaw<{ date: string; orders: number; revenue: number }[]>`
          SELECT to_char((o."createdAt" AT TIME ZONE ${TIME_ZONE})::date, 'YYYY-MM-DD') AS "date",
            count(*)::int AS "orders", COALESCE(sum(o."total"), 0)::int AS "revenue"
          FROM "orders" o WHERE ${placed} AND ${kept}
          GROUP BY 1 ORDER BY 1`,
        this.prisma.$queryRaw<{ name: string; quantity: number; revenue: number }[]>`
          SELECT i."productName" AS "name", sum(i."quantity")::int AS "quantity",
            sum(i."quantity" * i."unitPrice")::int AS "revenue"
          FROM "order_items" i JOIN "orders" o ON o."id" = i."orderId"
          WHERE ${placed} AND ${kept}
          GROUP BY i."productName" ORDER BY "quantity" DESC, "name" LIMIT 5`,
        this.prisma.$queryRaw<{ wilayaId: number; name: string; orders: number }[]>`
          SELECT w."id" AS "wilayaId", w."nameFr" AS "name", count(*)::int AS "orders"
          FROM "orders" o JOIN "wilayas" w ON w."id" = o."wilayaId"
          WHERE ${placed} AND ${kept}
          GROUP BY w."id", w."nameFr" ORDER BY "orders" DESC, w."id" LIMIT 5`,
        // Waiting for the admin right now, whatever the period.
        this.prisma.order.count({ where: { status: 'pending' } }),
      ]);

    // Days without orders are filled with zeros, so a chart has no holes.
    const byDay = new Map(daily.map((d) => [d.date, d]));
    const days: { date: string; orders: number; revenue: number }[] = [];
    for (let day = from; day <= to; day = addDays(day, 1)) {
      days.push(byDay.get(day) ?? { date: day, orders: 0, revenue: 0 });
    }

    const statusCounts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<
      (typeof STATUSES)[number],
      number
    >;
    for (const row of byStatus) {
      statusCounts[row.status as (typeof STATUSES)[number]] = row.count;
    }

    const [{ orders, revenue }] = totals;
    return {
      from,
      to,
      orders,
      revenue,
      averageOrder: orders > 0 ? Math.round(revenue / orders) : 0,
      pendingOrders: pending,
      statusCounts,
      daily: days,
      topProducts,
      topWilayas,
    };
  }
}
