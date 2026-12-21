/** An Algerian mobile number as the backend accepts it: 05/06/07 then 8 digits, with +213 or 00213 allowed. */
export const isMobile = (raw: string) => /^0[567]\d{8}$/.test(toLocal(raw));

const toLocal = (raw: string) => raw.replace(/[\s.-]/g, "").replace(/^(\+213|00213)/, "0");

/** International digits without "+", the format Meta matches on: 0550123456 becomes 213550123456. */
export const toInternational = (raw: string) => `213${toLocal(raw).slice(1)}`;
