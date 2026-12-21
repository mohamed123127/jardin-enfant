import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CheckStockDto } from './stock.schema.js';

@Injectable()
export class StockService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Tells whether every requested variant is still available in that quantity.
   * Lines for the same variant are added up. A variant that no longer exists,
   * or whose product is hidden, has 0 available.
   */
  async check({ items }: CheckStockDto) {
    const requested = new Map<number, number>();
    for (const { variantId, quantity } of items) {
      requested.set(variantId, (requested.get(variantId) ?? 0) + quantity);
    }
    const rows = await this.prisma.variant.findMany({
      where: {
        id: { in: [...requested.keys()] },
        product: { isVisible: true },
      },
      select: { id: true, stock: true },
    });
    const stock = new Map(rows.map((row) => [row.id, row.stock]));
    const lines = [...requested].map(([variantId, quantity]) => {
      const available = stock.get(variantId) ?? 0;
      return {
        variantId,
        requested: quantity,
        available,
        ok: quantity <= available,
      };
    });
    return { ok: lines.every((line) => line.ok), items: lines };
  }
}
