/**
 * Approximate Fajr time for Dhaka (23.8103, 90.4125), computed from the
 * solar position with the sun 18 degrees below the horizon. This is a
 * calculation, not an official timetable — always label it আনুমানিক and
 * tell people to confirm jamaat time with their mosque.
 */
const DHAKA = { lat: 23.8103, lng: 90.4125, tzHours: 6 };
const FAJR_ANGLE = 18;

function julianDay(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5;
}

function sunPosition(jd: number) {
  const d = jd - 2451545.0;
  const g = ((357.529 + 0.98560028 * d) % 360) * (Math.PI / 180);
  const q = (280.459 + 0.98564736 * d) % 360;
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * (Math.PI / 180);
  const e = (23.439 - 0.00000036 * d) * (Math.PI / 180);
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / (Math.PI / 180) / 15;
  const decl = Math.asin(Math.sin(e) * Math.sin(l));
  const eqTime = q / 15 - (((ra % 24) + 24) % 24);
  return { decl, eqTime: eqTime > 12 ? eqTime - 24 : eqTime };
}

/** Fajr as a Date (UTC instant) for the given Asia/Dhaka calendar date. */
export function approxDhakaFajr(year: number, month: number, day: number): Date {
  const noonUtc = new Date(Date.UTC(year, month - 1, day, 6, 0, 0));
  const { decl, eqTime } = sunPosition(julianDay(noonUtc));
  const latRad = DHAKA.lat * (Math.PI / 180);
  const cosH =
    (Math.sin(-FAJR_ANGLE * (Math.PI / 180)) - Math.sin(latRad) * Math.sin(decl)) /
    (Math.cos(latRad) * Math.cos(decl));
  const hourAngle = Math.acos(Math.min(1, Math.max(-1, cosH))) / (Math.PI / 180) / 15;
  const solarNoonLocal = 12 - eqTime - DHAKA.lng / 15 + DHAKA.tzHours;
  const fajrLocalHours = solarNoonLocal - hourAngle;
  return new Date(Date.UTC(year, month - 1, day) + (fajrLocalHours - DHAKA.tzHours) * 3600000);
}

/** Next upcoming approximate Fajr (today if still ahead, else tomorrow). */
export function nextApproxDhakaFajr(now: Date): Date {
  const dhakaNow = new Date(now.getTime() + DHAKA.tzHours * 3600000);
  const today = approxDhakaFajr(
    dhakaNow.getUTCFullYear(),
    dhakaNow.getUTCMonth() + 1,
    dhakaNow.getUTCDate()
  );
  if (today.getTime() > now.getTime()) return today;
  const tomorrow = new Date(dhakaNow.getTime() + 86400000);
  return approxDhakaFajr(
    tomorrow.getUTCFullYear(),
    tomorrow.getUTCMonth() + 1,
    tomorrow.getUTCDate()
  );
}

export function toBanglaDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯".charAt(Number(d)));
}
