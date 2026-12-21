import { ServiceUnavailableException } from '@nestjs/common';
import {
  CarrierBusyException,
  CarrierRejectedException,
  DeliveryCarrier,
  type CarrierCommune,
  type CarrierStopDesk,
  type CarrierWilaya,
  type ParcelRequest,
  type TrackingEvent,
} from '../src/delivery/delivery-carrier.js';

/**
 * In-memory carrier: tests read `parcels` and set `failing` to simulate an outage.
 * `busyUntil` makes createParcel fail for a temporary reason (E-com 429), `rejectingCreate` for a permanent one.
 */
export class FakeDeliveryCarrier extends DeliveryCarrier {
  served: CarrierWilaya[] = [];
  communeList = new Map<number, CarrierCommune[]>();
  desks = new Map<number, CarrierStopDesk[]>();
  parcels: (ParcelRequest & { trackingNumber: string })[] = [];
  history = new Map<string, TrackingEvent[]>();
  /** Tracking numbers whose tracking fails. */
  untrackable = new Set<string>();
  cancelled: string[] = [];
  failing = false;
  failingCreate = false;
  busyUntil: Date | null = null;
  rejectingCreate = false;

  isConfigured() {
    return true;
  }

  reset() {
    this.parcels = [];
    this.history.clear();
    this.untrackable.clear();
    this.cancelled = [];
    this.failing = false;
    this.failingCreate = false;
    this.busyUntil = null;
    this.rejectingCreate = false;
  }

  wilayas() {
    return this.check(() => this.served);
  }

  communes(wilayaId: number) {
    return this.check(() => this.communeList.get(wilayaId) ?? []);
  }

  stopDesks(wilayaId: number) {
    return this.check(() => this.desks.get(wilayaId) ?? []);
  }

  createParcel(request: ParcelRequest) {
    return this.check(() => {
      if (this.busyUntil) {
        throw new CarrierBusyException('The carrier quota is used up', this.busyUntil);
      }
      if (this.rejectingCreate) {
        throw new CarrierRejectedException('The carrier rejected the address', [
          { path: 'adresse', message: 'Adresse invalide' },
        ]);
      }
      if (this.failingCreate) {
        throw new ServiceUnavailableException('The carrier refused the parcel');
      }
      const trackingNumber = `ECOM-${1000 + this.parcels.length}`;
      this.parcels.push({ ...request, trackingNumber });
      return { trackingNumber };
    });
  }

  findParcelByOrderId(orderId: string) {
    return this.check(() => {
      const parcel = this.parcels.find((p) => p.orderId === orderId);
      return parcel ? { trackingNumber: parcel.trackingNumber } : null;
    });
  }

  track(trackingNumber: string) {
    return this.check(() => {
      if (this.untrackable.has(trackingNumber)) {
        throw new ServiceUnavailableException('Tracking is not available');
      }
      return this.history.get(trackingNumber) ?? [];
    });
  }

  cancel(trackingNumber: string) {
    return this.check(() => void this.cancelled.push(trackingNumber));
  }

  private async check<T>(action: () => T): Promise<T> {
    if (this.failing) {
      throw new ServiceUnavailableException('The carrier is not available');
    }
    return action();
  }
}
