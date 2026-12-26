/**
 * Integer-paise monetary utilities.
 * Never uses floating-point arithmetic for financial calculations.
 */

const INR_GROUPING = new Intl.NumberFormat('en-IN');

/**
 * Formats integer paise into INR string, e.g.:
 * 120050 -> "₹1,200.50"
 * -20000 -> "-₹200.00"
 * 10000 (omitTrailingZeroDecimals=true) -> "₹100"
 */
export function formatINR(
  amountMinor: number,
  options?: { showSign?: boolean; omitZeroDecimals?: boolean },
): string {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new Error(`Expected integer paise, received: ${amountMinor}`);
  }

  const isNegative = amountMinor < 0;
  const absMinor = Math.abs(amountMinor);
  const rupees = Math.floor(absMinor / 100);
  const paise = absMinor % 100;

  const formattedRupees = INR_GROUPING.format(rupees);
  const decimals =
    options?.omitZeroDecimals && paise === 0
      ? ''
      : `.${paise.toString().padStart(2, '0')}`;

  const sign = isNegative ? '-' : options?.showSign && amountMinor > 0 ? '+' : '';
  return `${sign}₹${formattedRupees}${decimals}`;
}

/**
 * Parses a user-entered INR string (e.g. "1200.50", "₹1,200.5", "100") into integer paise.
 * Returns null if invalid or negative.
 */
export function parseINRToPaise(raw: string): number | null {
  const cleaned = raw.replace(/[₹,\s]/g, '').trim();
  if (!cleaned) {
    return null;
  }

  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) {
    return null;
  }

  const [wholePart = '0', fracPart = ''] = cleaned.split('.');
  const rupees = Number.parseInt(wholePart, 10);
  const paise = Number.parseInt(fracPart.padEnd(2, '0'), 10);

  const totalMinor = rupees * 100 + paise;
  if (!Number.isSafeInteger(totalMinor)) {
    return null;
  }

  return totalMinor;
}

/**
 * Converts integer paise to plain decimal string for text inputs (e.g., 10050 -> "100.50").
 */
export function paiseToInputString(amountMinor: number): string {
  const abs = Math.abs(amountMinor);
  const rupees = Math.floor(abs / 100);
  const paise = abs % 100;
  return paise === 0 ? String(rupees) : `${rupees}.${paise.toString().padStart(2, '0')}`;
}
