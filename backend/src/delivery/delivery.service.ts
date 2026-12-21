import { Injectable } from '@nestjs/common';
import { deliveryFeeFor, FREE_DELIVERY_FROM } from '../orders/delivery-fee.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { DeliveryCarrier } from './delivery-carrier.js';

export interface DeliveryWilaya {
  id: number;
  nameFr: string;
  nameAr: string;
  homeFee: number | null;
  deskFee: number | null;
  /** The home fee of an order above the free delivery line. Null when home is not offered. */
  reducedHomeFee: number | null;
}

/** A mode is offered only when the carrier serves it and our fee for it is set (above 0). */
const offered = (served: boolean, fee: number) =>
  served && fee > 0 ? fee : null;

@Injectable()
export class DeliveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly carrier: DeliveryCarrier,
  ) {}

  async wilayas(): Promise<DeliveryWilaya[]> {
    const [served, rows] = await Promise.all([
      this.carrier.wilayas(),
      this.prisma.wilaya.findMany({ orderBy: { id: 'asc' } }),
    ]);
    const modes = new Map(served.map((w) => [w.id, w]));
    return rows.flatMap((row) => {
      const mode = modes.get(row.id);
      if (!mode) return [];
      const homeFee = offered(mode.home, row.homeFee);
      const deskFee = offered(mode.desk, row.deskFee);
      if (homeFee === null && deskFee === null) return [];
      const reducedHomeFee =
        homeFee === null ? null : deliveryFeeFor(FREE_DELIVERY_FROM, 'home', row);
      return [
        { id: row.id, nameFr: row.nameFr, nameAr: row.nameAr, homeFee, deskFee, reducedHomeFee },
      ];
    });
  }

  async communes(wilayaId: number) {
    const communes = await this.carrier.communes(wilayaId);
    return communes.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }

  stopDesks(wilayaId: number) {
    return this.carrier.stopDesks(wilayaId);
  }
}
