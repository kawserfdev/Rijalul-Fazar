const BANGLA_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"] as const;

export function toBanglaDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (digit) => BANGLA_DIGITS[Number(digit)] ?? digit);
}

/** Real global serial label, e.g. রিজালুল ফজর #১৫,৪২০ */
export function formatSerial(serial: number): string {
  return `রিজালুল ফজর #${toBanglaDigits(serial.toLocaleString("en-IN"))}`;
}

/** Local preview serial — never presented as a real global serial. */
export function formatPreviewSerial(counter: number): string {
  return `প্রিভিউ-${toBanglaDigits(String(counter).padStart(4, "0"))}`;
}

/** Bangla display date for an ISO date (YYYY-MM-DD), or "" when invalid. */
export function formatDateBn(iso: string): string {
  if (!iso) {
    return "";
  }
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat("bn-BD", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}
