/**
 * All 64 districts of Bangladesh with stable English slug codes.
 * Codes match the district_code format validated in
 * `src/lib/validation/schemas.ts` (lowercase slug, 2-40 chars).
 * NOTE: this list is for UI selection; authoritative geographic registry
 * validation remains deferred per the schema note.
 */
export interface District {
  readonly code: string;
  readonly nameBn: string;
}

export const DISTRICTS: readonly District[] = [
  // বরিশাল বিভাগ
  { code: "barguna", nameBn: "বরগুনা" },
  { code: "barishal", nameBn: "বরিশাল" },
  { code: "bhola", nameBn: "ভোলা" },
  { code: "jhalokati", nameBn: "ঝালকাঠি" },
  { code: "patuakhali", nameBn: "পটুয়াখালী" },
  { code: "pirozpur", nameBn: "পিরোজপুর" },
  // চট্টগ্রাম বিভাগ
  { code: "bandarban", nameBn: "বান্দরবান" },
  { code: "brahmanbaria", nameBn: "ব্রাহ্মণবাড়িয়া" },
  { code: "chandpur", nameBn: "চাঁদপুর" },
  { code: "chattogram", nameBn: "চট্টগ্রাম" },
  { code: "cumilla", nameBn: "কুমিল্লা" },
  { code: "coxs-bazar", nameBn: "কক্সবাজার" },
  { code: "feni", nameBn: "ফেনী" },
  { code: "khagrachhari", nameBn: "খাগড়াছড়ি" },
  { code: "lakshmipur", nameBn: "লক্ষ্মীপুর" },
  { code: "noakhali", nameBn: "নোয়াখালী" },
  { code: "rangamati", nameBn: "রাঙ্গামাটি" },
  // ঢাকা বিভাগ
  { code: "dhaka", nameBn: "ঢাকা" },
  { code: "faridpur", nameBn: "ফরিদপুর" },
  { code: "gazipur", nameBn: "গাজীপুর" },
  { code: "gopalganj", nameBn: "গোপালগঞ্জ" },
  { code: "kishoreganj", nameBn: "কিশোরগঞ্জ" },
  { code: "madaripur", nameBn: "মাদারীপুর" },
  { code: "manikganj", nameBn: "মানিকগঞ্জ" },
  { code: "munshiganj", nameBn: "মুন্সীগঞ্জ" },
  { code: "narayanganj", nameBn: "নারায়ণগঞ্জ" },
  { code: "narsingdi", nameBn: "নরসিংদী" },
  { code: "rajbari", nameBn: "রাজবাড়ী" },
  { code: "shariatpur", nameBn: "শরীয়তপুর" },
  { code: "tangail", nameBn: "টাঙ্গাইল" },
  // খুলনা বিভাগ
  { code: "bagerhat", nameBn: "বাগেরহাট" },
  { code: "chuadanga", nameBn: "চুয়াডাঙ্গা" },
  { code: "jashore", nameBn: "যশোর" },
  { code: "jhenaidah", nameBn: "ঝিনাইদহ" },
  { code: "khulna", nameBn: "খুলনা" },
  { code: "kushtia", nameBn: "কুষ্টিয়া" },
  { code: "magura", nameBn: "মাগুরা" },
  { code: "meherpur", nameBn: "মেহেরপুর" },
  { code: "narail", nameBn: "নড়াইল" },
  { code: "satkhira", nameBn: "সাতক্ষীরা" },
  // ময়মনসিংহ বিভাগ
  { code: "jamalpur", nameBn: "জামালপুর" },
  { code: "mymensingh", nameBn: "ময়মনসিংহ" },
  { code: "netrokona", nameBn: "নেত্রকোণা" },
  { code: "sherpur", nameBn: "শেরপুর" },
  // রাজশাহী বিভাগ
  { code: "bogura", nameBn: "বগুড়া" },
  { code: "joypurhat", nameBn: "জয়পুরহাট" },
  { code: "naogaon", nameBn: "নওগাঁ" },
  { code: "natore", nameBn: "নাটোর" },
  { code: "chapainawabganj", nameBn: "চাঁপাইনবাবগঞ্জ" },
  { code: "pabna", nameBn: "পাবনা" },
  { code: "rajshahi", nameBn: "রাজশাহী" },
  { code: "sirajganj", nameBn: "সিরাজগঞ্জ" },
  // রংপুর বিভাগ
  { code: "dinajpur", nameBn: "দিনাজপুর" },
  { code: "gaibandha", nameBn: "গাইবান্ধা" },
  { code: "kurigram", nameBn: "কুড়িগ্রাম" },
  { code: "lalmonirhat", nameBn: "লালমনিরহাট" },
  { code: "nilphamari", nameBn: "নীলফামারী" },
  { code: "panchagarh", nameBn: "পঞ্চগড়" },
  { code: "rangpur", nameBn: "রংপুর" },
  { code: "thakurgaon", nameBn: "ঠাকুরগাঁও" },
  // সিলেট বিভাগ
  { code: "habiganj", nameBn: "হবিগঞ্জ" },
  { code: "moulvibazar", nameBn: "মৌলভীবাজার" },
  { code: "sunamganj", nameBn: "সুনামগঞ্জ" },
  { code: "sylhet", nameBn: "সিলেট" },
] as const;

const DISTRICT_BY_CODE = new Map(DISTRICTS.map((district) => [district.code, district]));

export function isDistrictCode(value: unknown): value is string {
  return typeof value === "string" && DISTRICT_BY_CODE.has(value);
}

export function districtNameBn(code: string): string {
  return DISTRICT_BY_CODE.get(code)?.nameBn ?? code;
}
