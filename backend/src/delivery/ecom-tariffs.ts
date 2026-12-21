export interface WilayaTariff {
  id: number;
  homeFee: number;
  deskFee: number;
}

const amount = (value: unknown) => {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
};

/**
 * Reads the `wilayas` rows of E-com `GET /tarifs`. E-com serves wilayas 1 to 58
 * only. A mode the row does not price gets 0, which our checkout reads as "not offered".
 */
export function parseEcomTariffs(body: unknown): WilayaTariff[] {
  const rows = (body as { wilayas?: unknown })?.wilayas;
  if (!Array.isArray(rows)) throw new Error('Unexpected E-com tariffs response');
  return rows.flatMap((row: Record<string, unknown>) => {
    const id = Number(row?.wilaya);
    if (!Number.isInteger(id) || id < 1 || id > 58) return [];
    return [{ id, homeFee: amount(row.domicile), deskFee: amount(row.stopdesk) }];
  });
}
