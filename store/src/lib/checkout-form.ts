import type { CouponCheck } from "@/app/actions";
import { offeredModes } from "./delivery";
import { isMobile } from "./phone";
import type { Commune, DeliveryType, DeliveryWilaya, StopDesk } from "./types";

export type Remote<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; data: T[] }
  | { status: "error" };

export type FieldKey = "customerName" | "phone" | "wilaya" | "deliveryType" | "commune" | "address" | "stopDesk";
export type FieldErrors = Partial<Record<FieldKey, true>>;

export type FailReason = "stock" | "server" | "network" | "invalid" | "limit" | "coupon";

export type SubmitState =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "done" }
  | { status: "failed"; reason: FailReason };

/** "unapplied": a code was typed and the order sent without pressing Apply. */
export type CouponProblem = "invalid" | "limit" | "unreachable" | "unapplied";

export type CouponState =
  | { status: "none" }
  | { status: "checking"; code: string }
  | { status: "applied"; code: string; value: number }
  | { status: "rejected"; reason: CouponProblem };

export type StockState = { key: string; result: "ok" | "problem" | "error" } | null;

export interface FormState {
  customerName: string;
  phone: string;
  wilayaId: number | null;
  deliveryType: DeliveryType | null;
  commune: string;
  stopDeskId: string | null;
  address: string;
  note: string;
  couponInput: string;
  coupon: CouponState;
  communes: Remote<Commune>;
  stopDesks: Remote<StopDesk>;
  errors: FieldErrors;
  submit: SubmitState;
  stock: StockState;
  stockRound: number;
  /** Bumped whenever errors are shown, so the view scrolls to the first one. */
  errorRound: number;
}

export const initialForm: FormState = {
  customerName: "",
  phone: "",
  wilayaId: null,
  deliveryType: null,
  commune: "",
  stopDeskId: null,
  address: "",
  note: "",
  couponInput: "",
  coupon: { status: "none" },
  communes: { status: "idle" },
  stopDesks: { status: "idle" },
  errors: {},
  submit: { status: "idle" },
  stock: null,
  stockRound: 0,
  errorRound: 0,
};

type TextField = "customerName" | "phone" | "address" | "note" | "commune" | "stopDeskId";

export type Action =
  | { type: "edit"; field: TextField; value: string }
  | { type: "pickWilaya"; wilaya: DeliveryWilaya }
  | { type: "pickMode"; mode: DeliveryType }
  | { type: "geoLoading"; what: "communes" | "stopDesks" }
  | { type: "communes"; wilayaId: number; data: Commune[] | null }
  | { type: "stopDesks"; wilayaId: number; data: StopDesk[] | null }
  | { type: "stock"; key: string; result: "ok" | "problem" | "error" }
  | { type: "recheckStock" }
  | { type: "typeCoupon"; value: string }
  | { type: "checkingCoupon"; code: string }
  | { type: "couponChecked"; code: string; result: CouponCheck }
  | { type: "removeCoupon" }
  | { type: "unappliedCoupon" }
  | { type: "invalid"; errors: FieldErrors }
  | { type: "submitting" }
  | { type: "failed"; reason: FailReason; errors?: FieldErrors }
  | { type: "done" };

const FIELD_OF_TEXT: Record<TextField, FieldKey | null> = {
  customerName: "customerName",
  phone: "phone",
  address: "address",
  note: null,
  commune: "commune",
  stopDeskId: "stopDesk",
};

const without = (errors: FieldErrors, ...keys: (FieldKey | null)[]): FieldErrors => {
  if (!keys.some((key) => key && errors[key])) return errors;
  const next = { ...errors };
  for (const key of keys) if (key) delete next[key];
  return next;
};

/** Keeps the chosen mode when the new wilaya offers it; otherwise picks the only offered one, or none. */
export function modeAfterWilaya(wilaya: DeliveryWilaya, current: DeliveryType | null): DeliveryType | null {
  const offered = offeredModes(wilaya);
  if (current && offered.includes(current)) return current;
  return offered.length === 1 ? offered[0] : null;
}

export function formReducer(state: FormState, action: Action): FormState {
  switch (action.type) {
    case "edit":
      return { ...state, [action.field]: action.value, errors: without(state.errors, FIELD_OF_TEXT[action.field]) };
    case "pickWilaya": {
      const mode = modeAfterWilaya(action.wilaya, state.deliveryType);
      return {
        ...state,
        wilayaId: action.wilaya.id,
        deliveryType: mode,
        commune: "",
        stopDeskId: null,
        communes: { status: "loading" },
        stopDesks: mode === "desk" ? { status: "loading" } : { status: "idle" },
        errors: without(state.errors, "wilaya", "deliveryType", "commune", "stopDesk"),
      };
    }
    case "pickMode":
      return {
        ...state,
        deliveryType: action.mode,
        stopDeskId: null,
        errors: without(state.errors, "deliveryType", "address", "stopDesk"),
        stopDesks: action.mode === "desk" && state.stopDesks.status === "idle" ? { status: "loading" } : state.stopDesks,
      };
    case "geoLoading":
      return { ...state, [action.what]: { status: "loading" } };
    case "communes":
      if (action.wilayaId !== state.wilayaId) return state;
      return { ...state, communes: action.data ? { status: "ready", data: action.data } : { status: "error" } };
    case "stopDesks":
      if (action.wilayaId !== state.wilayaId) return state;
      return { ...state, stopDesks: action.data ? { status: "ready", data: action.data } : { status: "error" } };
    case "stock":
      return { ...state, stock: { key: action.key, result: action.result } };
    case "recheckStock":
      return { ...state, stockRound: state.stockRound + 1 };
    case "typeCoupon":
      return { ...state, couponInput: action.value, coupon: { status: "none" } };
    case "checkingCoupon":
      return { ...state, coupon: { status: "checking", code: action.code } };
    case "couponChecked": {
      // The code was edited or removed while the answer was on its way.
      if (state.coupon.status !== "checking" || state.coupon.code !== action.code) return state;
      const { result } = action;
      return {
        ...state,
        coupon: result.ok
          ? { status: "applied", code: action.code, value: result.value }
          : { status: "rejected", reason: result.reason },
      };
    }
    case "removeCoupon":
      return { ...state, couponInput: "", coupon: { status: "none" } };
    case "unappliedCoupon":
      return { ...state, coupon: { status: "rejected", reason: "unapplied" }, errorRound: state.errorRound + 1 };
    case "invalid":
      return { ...state, errors: action.errors, errorRound: state.errorRound + 1 };
    case "submitting":
      return { ...state, submit: { status: "submitting" } };
    case "failed":
      return {
        ...state,
        submit: { status: "failed", reason: action.reason },
        errors: action.errors ?? state.errors,
        coupon: action.reason === "coupon" ? { status: "rejected", reason: "invalid" } : state.coupon,
        errorRound: state.errorRound + 1,
      };
    case "done":
      return { ...state, submit: { status: "done" } };
  }
}

export function validate(state: FormState): FieldErrors {
  const errors: FieldErrors = {};
  if (state.customerName.trim().length < 2) errors.customerName = true;
  if (!isMobile(state.phone)) errors.phone = true;
  if (state.wilayaId == null) errors.wilaya = true;
  if (!state.deliveryType) errors.deliveryType = true;
  if (!state.commune) errors.commune = true;
  if (state.deliveryType === "home" && state.address.trim().length < 5) errors.address = true;
  if (state.deliveryType === "desk" && !state.stopDeskId) errors.stopDesk = true;
  return errors;
}

const FIELD_OF_PATH: Record<string, FieldKey> = {
  customerName: "customerName",
  phone: "phone",
  wilayaId: "wilaya",
  deliveryType: "deliveryType",
  commune: "commune",
  address: "address",
  stopDeskId: "stopDesk",
};

/** Field errors the backend reported for form fields; paths of anything else are left out. */
export function errorsFromPaths(paths: string[]): FieldErrors {
  const errors: FieldErrors = {};
  for (const path of paths) {
    const field = FIELD_OF_PATH[path];
    if (field) errors[field] = true;
  }
  return errors;
}
