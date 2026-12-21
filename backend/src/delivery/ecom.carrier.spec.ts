import {
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ShippingError, type ShippingProvider } from '@dz-delivery/core';
import {
  CarrierBusyException,
  CarrierRejectedException,
  type ParcelRequest,
} from './delivery-carrier.js';
import { EcomCarrier } from './ecom.carrier.js';

describe('EcomCarrier without keys', () => {
  const saved = { key: process.env.ECOM_API_KEY, token: process.env.ECOM_API_TOKEN };

  beforeEach(() => {
    delete process.env.ECOM_API_KEY;
    delete process.env.ECOM_API_TOKEN;
  });
  afterEach(() => {
    if (saved.key !== undefined) process.env.ECOM_API_KEY = saved.key;
    if (saved.token !== undefined) process.env.ECOM_API_TOKEN = saved.token;
  });

  it('answers 503 on every call instead of failing at startup', async () => {
    const carrier = new EcomCarrier();
    expect(carrier.isConfigured()).toBe(false);
    await expect(carrier.wilayas()).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(carrier.communes(16)).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(carrier.stopDesks(16)).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(carrier.findParcelByOrderId('1')).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(carrier.track('X')).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(carrier.cancel('X')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});

type Sdk = {
  [K in 'getWilayas' | 'getCommunes' | 'getStopDesks' | 'createParcel' | 'listParcels' | 'track' | 'cancelParcel']: ReturnType<typeof vi.fn>;
};

class SdkCarrier extends EcomCarrier {
  constructor(private readonly sdk: Sdk) {
    super();
  }
  protected override client() {
    return this.sdk as unknown as ShippingProvider;
  }
}

const history = (...statuses: string[]) => ({
  events: statuses.map((status, i) => ({ status, label: status, at: `2026-12-0${i + 1}T10:00:00Z` })),
});

const homeParcel: ParcelRequest = {
  orderId: '1',
  recipientName: 'Amina',
  phone: '0550123456',
  wilayaId: 16,
  communeName: 'Bab Ezzouar',
  address: '12 rue des Oliviers',
  price: 4600,
  items: [{ name: 'Ensemble', quantity: 2 }],
};

describe('EcomCarrier with the SDK', () => {
  const start = Date.parse('2026-12-04T10:00:00Z');
  let sdk: Sdk;
  let carrier: SdkCarrier;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(start);
    sdk = {
      getWilayas: vi.fn().mockResolvedValue([{ id: '16' }]),
      getCommunes: vi.fn().mockResolvedValue([{ id: '1', name: 'Bab Ezzouar' }]),
      getStopDesks: vi.fn().mockResolvedValue([]),
      createParcel: vi.fn().mockResolvedValue({ trackingNumber: 'T1' }),
      listParcels: vi.fn().mockResolvedValue({ parcels: [] }),
      track: vi.fn().mockResolvedValue(history('created')),
      cancelParcel: vi.fn().mockResolvedValue(undefined),
    };
    carrier = new SdkCarrier(sdk);
  });
  afterEach(() => vi.useRealTimers());

  describe('quota', () => {
    it('takes no slot for a list the SDK already holds', async () => {
      for (let i = 0; i < 100; i += 1) {
        await carrier.wilayas();
        await carrier.communes(16);
      }
      for (let i = 0; i < 43; i += 1) await carrier.findParcelByOrderId('1');
      await expect(carrier.findParcelByOrderId('1')).rejects.toBeInstanceOf(CarrierBusyException);
    });

    it('takes a slot again for a list the SDK failed to load', async () => {
      sdk.getWilayas.mockRejectedValueOnce(new ShippingError('NETWORK_ERROR', 'offline'));
      await expect(carrier.wilayas()).rejects.toBeInstanceOf(CarrierBusyException);
      await carrier.wilayas();
      await carrier.wilayas();
      for (let i = 0; i < 43; i += 1) await carrier.findParcelByOrderId('1');
      await expect(carrier.findParcelByOrderId('1')).rejects.toBeInstanceOf(CarrierBusyException);
    });

    it('refuses locally with the time a slot frees up, without calling the SDK', async () => {
      for (let i = 0; i < 45; i += 1) await carrier.findParcelByOrderId('1');
      sdk.listParcels.mockClear();
      const error = await carrier.findParcelByOrderId('1').catch((e: unknown) => e);
      expect(error).toBeInstanceOf(CarrierBusyException);
      expect((error as CarrierBusyException).retryAt).toEqual(new Date(start + 60_000));
      expect(sdk.listParcels).not.toHaveBeenCalled();
    });

    it('keeps the order calls going when tracking has used its share', async () => {
      for (let i = 0; i < 27; i += 1) await carrier.track(`T${i}`);
      await expect(carrier.track('T99')).rejects.toBeInstanceOf(CarrierBusyException);
      await expect(carrier.findParcelByOrderId('1')).resolves.toBeNull();
    });

    it('loads the communes of a home parcel under the order priority, and none for a stop desk', async () => {
      await carrier.createParcel(homeParcel);
      expect(sdk.getCommunes).toHaveBeenCalledWith(16);
      sdk.getCommunes.mockClear();
      await carrier.createParcel({ ...homeParcel, wilayaId: 31, stopDeskId: 'D31' });
      expect(sdk.getCommunes).not.toHaveBeenCalled();
    });
  });

  describe('errors', () => {
    it('blocks every call until retryAfter after a 429', async () => {
      sdk.createParcel.mockRejectedValueOnce(
        new ShippingError('RATE_LIMITED', 'quota_depasse', { retryAfter: 90 }),
      );
      const error = await carrier.createParcel(homeParcel).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(CarrierBusyException);
      expect((error as CarrierBusyException).retryAt).toEqual(new Date(start + 90_000));

      sdk.listParcels.mockClear();
      await expect(carrier.findParcelByOrderId('1')).rejects.toBeInstanceOf(CarrierBusyException);
      expect(sdk.listParcels).not.toHaveBeenCalled();

      vi.setSystemTime(start + 90_000);
      await expect(carrier.findParcelByOrderId('1')).resolves.toBeNull();
    });

    it('waits for the next minute when a 429 has no retryAfter', async () => {
      vi.setSystemTime(start + 20_000);
      sdk.listParcels.mockRejectedValueOnce(new ShippingError('RATE_LIMITED', 'quota_depasse'));
      const error = await carrier.findParcelByOrderId('1').catch((e: unknown) => e);
      expect((error as CarrierBusyException).retryAt).toEqual(new Date(start + 60_000));
    });

    it.each(['NETWORK_ERROR', 'PROVIDER_ERROR', 'UNKNOWN'] as const)(
      'treats %s as temporary',
      async (code) => {
        sdk.listParcels.mockRejectedValueOnce(new ShippingError(code, 'down'));
        const error = await carrier.findParcelByOrderId('1').catch((e: unknown) => e);
        expect(error).toBeInstanceOf(CarrierBusyException);
        expect((error as CarrierBusyException).retryAt).toEqual(new Date(start + 60_000));
      },
    );

    it('keeps the message and details of a validation error, and does not retry it', async () => {
      sdk.createParcel.mockRejectedValueOnce(
        new ShippingError('VALIDATION_ERROR', 'Adresse trop longue', {
          details: [{ field: 'adresse', message: 'max 100' }],
        }),
      );
      const error = await carrier.createParcel({ ...homeParcel, stopDeskId: 'D16' }).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(CarrierRejectedException);
      expect(error).not.toBeInstanceOf(CarrierBusyException);
      expect((error as CarrierRejectedException).getStatus()).toBe(422);
      expect((error as CarrierRejectedException).getResponse()).toEqual({
        message: 'Adresse trop longue',
        errors: [{ path: 'adresse', message: 'max 100' }],
      });
    });

    it('answers a bad key with a plain 503 and an unknown parcel with 404', async () => {
      sdk.listParcels.mockRejectedValueOnce(new ShippingError('AUTH_FAILED', 'bad key'));
      const auth = await carrier.findParcelByOrderId('1').catch((e: unknown) => e);
      expect(auth).toBeInstanceOf(ServiceUnavailableException);
      expect(auth).not.toBeInstanceOf(CarrierBusyException);

      sdk.cancelParcel.mockRejectedValueOnce(new ShippingError('NOT_FOUND', 'unknown'));
      await expect(carrier.cancel('X')).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('tracking cache', () => {
    it('asks the carrier once for the same parcel within five minutes', async () => {
      await carrier.track('T1');
      vi.setSystemTime(start + 4 * 60_000);
      await carrier.track('T1');
      expect(sdk.track).toHaveBeenCalledTimes(1);

      vi.setSystemTime(start + 5 * 60_000 + 1);
      await carrier.track('T1');
      expect(sdk.track).toHaveBeenCalledTimes(2);
    });

    it('makes one request for concurrent page views', async () => {
      await Promise.all([carrier.track('T1'), carrier.track('T1'), carrier.track('T1')]);
      expect(sdk.track).toHaveBeenCalledTimes(1);
    });

    it('does not cache a failed fetch', async () => {
      sdk.track.mockRejectedValueOnce(new ShippingError('NETWORK_ERROR', 'offline'));
      await expect(carrier.track('T1')).rejects.toBeInstanceOf(CarrierBusyException);
      await expect(carrier.track('T1')).resolves.toHaveLength(1);
      expect(sdk.track).toHaveBeenCalledTimes(2);
    });

    it.each(['delivered', 'returned', 'cancelled'])(
      'keeps a %s parcel for six hours',
      async (final) => {
        sdk.track.mockResolvedValue(history('in_transit', final));
        await carrier.track('T1');
        vi.setSystemTime(start + 5 * 60 * 60_000);
        await carrier.track('T1');
        expect(sdk.track).toHaveBeenCalledTimes(1);

        vi.setSystemTime(start + 6 * 60 * 60_000 + 1);
        await carrier.track('T1');
        expect(sdk.track).toHaveBeenCalledTimes(2);
      },
    );

    it('forgets a parcel once it is cancelled', async () => {
      await carrier.track('T1');
      await carrier.cancel('T1');
      await carrier.track('T1');
      expect(sdk.track).toHaveBeenCalledTimes(2);
    });
  });
});
