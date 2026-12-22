import { DISTRICTS, districtNameBn } from "@/lib/districts";

/**
 * Tile-grid map of Bangladesh: one rounded tile per district placed at its
 * approximate geographic position, shaded by today's self-reported
 * check-in aggregate. Suppressed districts (1–4) get the light shade and
 * are never given an exact number.
 */
const POS: Record<string, [number, number]> = {
  panchagarh: [2, 0],
  thakurgaon: [1, 1],
  nilphamari: [3, 1],
  lalmonirhat: [5, 1],
  kurigram: [6, 1],
  dinajpur: [2, 2],
  rangpur: [4, 2],
  gaibandha: [5, 2],
  sherpur: [6, 3],
  jamalpur: [6, 4],
  mymensingh: [7, 4],
  netrokona: [8, 3],
  sunamganj: [9, 3],
  sylhet: [10, 3],
  habiganj: [9, 4],
  moulvibazar: [10, 4],
  joypurhat: [3, 3],
  bogura: [4, 3],
  sirajganj: [5, 4],
  tangail: [6, 5],
  kishoreganj: [8, 5],
  brahmanbaria: [9, 5],
  naogaon: [2, 3],
  rajshahi: [2, 4],
  natore: [3, 4],
  pabna: [4, 5],
  chapainawabganj: [1, 4],
  kushtia: [3, 6],
  rajbari: [4, 6],
  manikganj: [5, 6],
  dhaka: [6, 6],
  gazipur: [7, 5],
  narsingdi: [8, 6],
  narayanganj: [7, 7],
  cumilla: [9, 6],
  chandpur: [8, 7],
  feni: [10, 7],
  meherpur: [2, 6],
  chuadanga: [2, 7],
  jhenaidah: [3, 7],
  magura: [4, 7],
  faridpur: [5, 7],
  munshiganj: [6, 7],
  madaripur: [5, 8],
  shariatpur: [6, 8],
  noakhali: [9, 8],
  lakshmipur: [8, 8],
  jashore: [3, 8],
  narail: [4, 8],
  gopalganj: [5, 9],
  barishal: [6, 9],
  bhola: [7, 10],
  chattogram: [10, 9],
  satkhira: [2, 9],
  khulna: [3, 9],
  bagerhat: [4, 9],
  pirozpur: [5, 10],
  jhalokati: [6, 10],
  patuakhali: [5, 11],
  barguna: [6, 11],
  khagrachhari: [11, 8],
  rangamati: [11, 9],
  bandarban: [11, 10],
  "coxs-bazar": [10, 11],
};

function shade(count: number | null | undefined): string {
  if (count === null) return "#a7e8a0"; // ১–৪, প্রকাশ নয়
  if (!count) return "#dbe7dd"; // ০
  if (count >= 20) return "#0b6e2f";
  if (count >= 10) return "#159947";
  return "#2fbf5a"; // ৫ বা বেশি
}

export function BangladeshTileMap({
  districtCounts,
}: {
  districtCounts: Record<string, number | null>;
}) {
  const cell = 26;
  const gap = 3;
  return (
    <svg
      viewBox={`0 0 ${12 * (cell + gap)} ${12 * (cell + gap)}`}
      className="h-auto w-full max-w-[280px]"
      role="img"
      aria-label="বাংলাদেশের জেলাভিত্তিক আজকের স্ব-প্রতিবেদিত ফজর অংশগ্রহণের মানচিত্র"
    >
      {DISTRICTS.map((district) => {
        const pos = POS[district.code];
        if (!pos) return null;
        const count = districtCounts[district.code];
        const label =
          count === null
            ? `${districtNameBn(district.code)}: ১–৪ জন, গোপনীয়তার জন্য প্রকাশ নয়`
            : `${districtNameBn(district.code)}: ${count ?? 0} জন (স্ব-প্রতিবেদিত)`;
        return (
          <rect
            key={district.code}
            x={pos[0] * (cell + gap)}
            y={pos[1] * (cell + gap)}
            width={cell}
            height={cell}
            rx={6}
            fill={shade(count)}
            stroke="#ffffff"
            strokeWidth={1.5}
          >
            <title>{label}</title>
          </rect>
        );
      })}
    </svg>
  );
}
