export const roundingOptions = [1, 100, 500, 1000] as const;
const ron = new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" });

export function formatMoney(bani: number) {
  return ron.format(bani / 100);
}

export function parseDecimal(value: string, precision: number, max: number, allowNegative = false) {
  const match = /^([+-]?)(\d{1,12})(?:[,.](\d{1,3}))?$/.exec(value.trim());
  if (!match || (!allowNegative && match[1] === "-") || (match[3]?.length ?? 0) > precision) return null;
  const digits = Number(match[2]) * 10 ** precision + Number((match[3] ?? "").padEnd(precision, "0"));
  if (!Number.isSafeInteger(digits) || digits > max) return null;
  return match[1] === "-" ? -digits : digits;
}

export function adjustedBani(amount: number, basisPoints: number, rounding: number) {
  const divisor = BigInt(rounding) * 10000n;
  const numerator = BigInt(amount) * BigInt(10000 + basisPoints);
  return Number(((numerator + divisor / 2n) / divisor) * BigInt(rounding));
}
