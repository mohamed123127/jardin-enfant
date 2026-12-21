import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  createClient,
  isShippingError,
  type ShippingError,
  type ShippingProvider,
} from '@dz-delivery/core';
import {
  CarrierBusyException,
  CarrierRejectedException,
  DeliveryCarrier,
  type CarrierCommune,
  type CarrierStopDesk,
  type CarrierWilaya,
  type ParcelRequest,
  type TrackingEvent,
} from './delivery-carrier.js';
import { CarrierQuota, type QuotaPriority } from './quota.js';

const MINUTE_MS = 60 * 1000;
const STOP_DESK_TTL_MS = 6 * 60 * MINUTE_MS;
const TRACKING_TTL_MS = 5 * MINUTE_MS;
const FINAL_TRACKING_TTL_MS = 6 * 60 * MINUTE_MS;
const TEMPORARY_RETRY_MS = MINUTE_MS;
const MAX_TRACKING_ENTRIES = 500;
const FINAL_STATUSES = new Set(['delivered', 'returned', 'cancelled']);

interface CachedStopDesks {
  at: number;
  desks: Promise<CarrierStopDesk[]>;
}

interface CachedTracking {
  expiresAt: number;
  events: Promise<TrackingEvent[]>;
}

@Injectable()
export class EcomCarrier extends DeliveryCarrier {
  private provider?: ShippingProvider;
  private readonly stopDeskCache = new Map<number, CachedStopDesks>();
  private readonly trackingCache = new Map<string, CachedTracking>();
  private readonly quota = new CarrierQuota(() => Date.now());
  /**
   * Lists the SDK holds for its lifetime. A call for one of them is free, so it
   * takes no slot. Added only after a success, because the SDK forgets a failed fetch.
   */
  private readonly sdkCached = new Set<string>();

  isConfigured() {
    return Boolean(process.env.ECOM_API_KEY && process.env.ECOM_API_TOKEN);
  }

  async wilayas(): Promise<CarrierWilaya[]> {
    const locations = await this.run('checkout', (c) => c.getWilayas(), 'wilayas');
    return locations.map((location) => {
      const raw = (location.raw ?? {}) as { domicile?: unknown; stopdesk?: unknown };
      return {
        id: Number(location.id),
        home: raw.domicile !== false,
        desk: raw.stopdesk !== false,
      };
    });
  }

  async communes(wilayaId: number): Promise<CarrierCommune[]> {
    const locations = await this.loadCommunes(wilayaId, 'checkout');
    return locations.map(({ id, name }) => ({ id, name }));
  }

  stopDesks(wilayaId: number): Promise<CarrierStopDesk[]> {
    const cached = this.stopDeskCache.get(wilayaId);
    if (cached && Date.now() - cached.at < STOP_DESK_TTL_MS) {
      return cached.desks;
    }
    const desks = this.run('checkout', (c) => c.getStopDesks({ wilayaId })).then((list) =>
      list.map((desk) => ({
        id: desk.id,
        name: desk.name,
        address: desk.address ?? null,
        phone: desk.phone ?? null,
      })),
    );
    this.stopDeskCache.set(wilayaId, { at: Date.now(), desks });
    desks.catch(() => this.stopDeskCache.delete(wilayaId));
    return desks;
  }

  async createParcel(request: ParcelRequest) {
    // A home parcel makes the SDK read the communes: load them under this order's priority.
    if (request.stopDeskId === undefined) {
      await this.loadCommunes(request.wilayaId, 'order');
    }
    const parcel = await this.run('order', (c) =>
      c.createParcel({
        recipientName: request.recipientName,
        phone: request.phone,
        wilayaId: request.wilayaId,
        communeName: request.communeName,
        address: request.address,
        isStopDesk: request.stopDeskId !== undefined,
        stopDeskId: request.stopDeskId,
        price: request.price,
        productList: request.items,
        orderId: request.orderId,
        remark: request.remark,
      }),
    );
    return { trackingNumber: parcel.trackingNumber };
  }

  async findParcelByOrderId(orderId: string) {
    // The carrier lists newest first and filters this page only.
    const page = await this.run('order', (c) =>
      c.listParcels({ orderId, page: 1, pageSize: 100 }),
    );
    const parcel = page.parcels[0];
    return parcel ? { trackingNumber: parcel.trackingNumber } : null;
  }

  /** One request for concurrent callers, shared for five minutes; a delivered, returned or cancelled parcel is kept six hours. */
  track(trackingNumber: string): Promise<TrackingEvent[]> {
    const now = Date.now();
    const cached = this.trackingCache.get(trackingNumber);
    if (cached && cached.expiresAt > now) return cached.events;

    this.dropExpiredTracking(now);
    const entry: CachedTracking = {
      expiresAt: now + TRACKING_TTL_MS,
      events: this.fetchTracking(trackingNumber),
    };
    this.trackingCache.set(trackingNumber, entry);
    entry.events.then(
      (events) => {
        const last = events[events.length - 1];
        if (last && FINAL_STATUSES.has(last.status)) {
          entry.expiresAt = Date.now() + FINAL_TRACKING_TTL_MS;
        }
      },
      () => {
        if (this.trackingCache.get(trackingNumber) === entry) {
          this.trackingCache.delete(trackingNumber);
        }
      },
    );
    return entry.events;
  }

  async cancel(trackingNumber: string) {
    this.trackingCache.delete(trackingNumber);
    await this.run('order', (c) => c.cancelParcel(trackingNumber));
  }

  private async fetchTracking(trackingNumber: string): Promise<TrackingEvent[]> {
    const { events } = await this.run('tracking', (c) => c.track(trackingNumber));
    return events.map(({ status, label, at }) => ({ status, label, at }));
  }

  private dropExpiredTracking(now: number) {
    if (this.trackingCache.size < MAX_TRACKING_ENTRIES) return;
    for (const [key, entry] of this.trackingCache) {
      if (entry.expiresAt <= now) this.trackingCache.delete(key);
    }
  }

  private async loadCommunes(wilayaId: number, priority: QuotaPriority) {
    return this.run(priority, (c) => c.getCommunes(wilayaId), `communes:${wilayaId}`);
  }

  protected client(): ShippingProvider {
    if (this.provider) return this.provider;
    const { ECOM_API_KEY, ECOM_API_TOKEN } = process.env;
    if (!ECOM_API_KEY || !ECOM_API_TOKEN) {
      throw new ServiceUnavailableException('The delivery carrier is not configured');
    }
    // The owner confirms by phone first, so parcels stay "En Préparation".
    this.provider = createClient('ecom', {
      apiKey: ECOM_API_KEY,
      apiToken: ECOM_API_TOKEN,
      autoValidate: false,
    });
    return this.provider;
  }

  /** Takes a quota slot (unless the SDK serves `cacheKey` from memory), calls the SDK, and sorts its errors into temporary and permanent. */
  private async run<T>(
    priority: QuotaPriority,
    action: (client: ShippingProvider) => Promise<T>,
    cacheKey?: string,
  ): Promise<T> {
    const client = this.client();
    if (!cacheKey || !this.sdkCached.has(cacheKey)) {
      const slot = this.quota.take(priority);
      if (!slot.ok) {
        throw new CarrierBusyException(
          'The carrier quota is used up for now',
          new Date(slot.retryAt),
        );
      }
    }
    try {
      const result = await action(client);
      if (cacheKey) this.sdkCached.add(cacheKey);
      return result;
    } catch (error) {
      throw isShippingError(error) ? this.toException(error) : error;
    }
  }

  private toException(error: ShippingError) {
    switch (error.code) {
      case 'NOT_FOUND':
        return new NotFoundException(error.message);
      case 'VALIDATION_ERROR':
        return new CarrierRejectedException(
          error.message,
          Array.isArray(error.details)
            ? error.details.map((d) => ({ path: d.field ?? '', message: d.message }))
            : [],
        );
      case 'AUTH_FAILED':
      case 'NOT_SUPPORTED':
        return new ServiceUnavailableException(error.message);
      case 'RATE_LIMITED': {
        const now = Date.now();
        const retryAt =
          error.retryAfter !== undefined && error.retryAfter > 0
            ? now + error.retryAfter * 1000
            : (Math.floor(now / MINUTE_MS) + 1) * MINUTE_MS;
        this.quota.block(retryAt);
        return new CarrierBusyException(error.message, new Date(retryAt));
      }
      default:
        return new CarrierBusyException(
          error.message,
          new Date(Date.now() + TEMPORARY_RETRY_MS),
        );
    }
  }
}
