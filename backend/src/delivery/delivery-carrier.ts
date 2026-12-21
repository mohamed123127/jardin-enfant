import {
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';

/** A wilaya the carrier serves, and the modes it serves there. */
export interface CarrierWilaya {
  id: number;
  home: boolean;
  desk: boolean;
}

export interface CarrierCommune {
  id: string;
  name: string;
}

export interface CarrierStopDesk {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
}

export interface ParcelRequest {
  /** Our order id as text: the key to find the parcel again. */
  orderId: string;
  recipientName: string;
  phone: string;
  wilayaId: number;
  communeName: string;
  address: string;
  /** The stop desk code, for a stop desk delivery. */
  stopDeskId?: string;
  /** Cash to collect on delivery. */
  price: number;
  items: { name: string; quantity: number }[];
  remark?: string;
}

export interface TrackingEvent {
  status: string;
  label: string;
  at: string;
}

/** A temporary failure: the same call is worth trying again at `retryAt`. */
export class CarrierBusyException extends ServiceUnavailableException {
  constructor(
    message: string,
    readonly retryAt: Date,
  ) {
    super(message);
  }
}

/** The carrier refused the data itself: trying again changes nothing until the order is fixed. */
export class CarrierRejectedException extends UnprocessableEntityException {
  constructor(message: string, errors: { path: string; message: string }[]) {
    super({ message, errors });
  }
}

/** The delivery company. E-com Delivery in production, a fake in tests. */
export abstract class DeliveryCarrier {
  /** False when the credentials are missing: every call then answers 503. */
  abstract isConfigured(): boolean;
  abstract wilayas(): Promise<CarrierWilaya[]>;
  abstract communes(wilayaId: number): Promise<CarrierCommune[]>;
  abstract stopDesks(wilayaId: number): Promise<CarrierStopDesk[]>;
  abstract createParcel(request: ParcelRequest): Promise<{ trackingNumber: string }>;
  /** The parcel created for this order id, or null. */
  abstract findParcelByOrderId(orderId: string): Promise<{ trackingNumber: string } | null>;
  /** The carrier history, oldest first. */
  abstract track(trackingNumber: string): Promise<TrackingEvent[]>;
  /** Cancelling a parcel the carrier no longer knows is an error the caller may ignore. */
  abstract cancel(trackingNumber: string): Promise<void>;
}
