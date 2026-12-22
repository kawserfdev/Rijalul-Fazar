"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { ActionButton } from "@/components/ui/PendingButton";
import { BANGLADESH_MAP_VIEWBOX, DISTRICT_SHAPES } from "@/lib/bangladesh-map-data";
import { toBanglaDigits } from "@/lib/prayer-time";

/**
 * Interactive 64-district vector map of Bangladesh.
 * Outlines come from the user-supplied standalone HTML map
 * (see src/lib/bangladesh-map-data.ts), restyled to the site's
 * emerald/gold design and coloured by REAL self-reported
 * participation aggregates only:
 *   ৫ বা বেশি  -> emerald shades
 *   ১–৪        -> light green, exact number never shown (suppression)
 *   ০ / নেই    -> light sage
 * No fabricated counts. District click selects it and shows an
 * honest detail line (or reports up via onSelect for a drawer).
 */

export function districtFill(count: number | null | undefined): string {
  if (count === null) return "#a7e8a0"; // ১–৪, প্রকাশ নয়
  if (!count) return "#dbe7dd"; // ০
  if (count >= 20) return "#0b532c";
  if (count >= 10) return "#13753e";
  return "#2fbf5a"; // ৫ বা বেশি
}

export function districtCountLabel(nameBn: string, count: number | null | undefined): string {
  if (count === null) return `${nameBn}: ১–৪ জন, গোপনীয়তার জন্য প্রকাশ নয়`;
  if (!count) return `${nameBn}: আজ এখনো চেক-ইন আসেনি`;
  return `${nameBn}: ${toBanglaDigits(count)} জন (স্ব-প্রতিবেদিত)`;
}

/** Short count shown on the map itself, under the district name. */
export function districtCountBadge(count: number | null | undefined): string {
  if (count === null) return "১–৪ · প্রকাশ নয়";
  if (!count) return "০";
  return toBanglaDigits(count);
}

export function BangladeshVectorMap({
  districtCounts,
  selectedCode,
  onSelect,
  compact = false,
  hideDetail = false,
}: {
  districtCounts: Record<string, number | null>;
  selectedCode?: string | null;
  onSelect?: (code: string) => void;
  compact?: boolean;
  hideDetail?: boolean;
}) {
  const [internalSelected, setInternalSelected] = useState<string | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(
    null
  );

  const selected = selectedCode !== undefined ? selectedCode : internalSelected;
  const selectedShape = DISTRICT_SHAPES.find((shape) => shape.code === selected);

  function select(code: string) {
    if (selectedCode === undefined) setInternalSelected(code);
    onSelect?.(code);
  }

  function resetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  return (
    <div className="w-full">
      <div className="relative overflow-hidden rounded-xl border border-border-sage bg-gradient-to-b from-white to-sage">
        <svg
          viewBox={BANGLADESH_MAP_VIEWBOX}
          className={`mx-auto block h-auto w-full touch-none select-none ${
            compact ? "max-h-[380px]" : "max-h-[640px]"
          } ${zoom > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
          role="group"
          aria-label="বাংলাদেশের ৬৪ জেলার ইন্টার‌্যাক্টিভ মানচিত্র — আজকের স্ব-প্রতিবেদিত ফজর অংশগ্রহণ"
          onPointerDown={(event) => {
            if (zoom <= 1) return;
            dragRef.current = {
              startX: event.clientX,
              startY: event.clientY,
              panX: pan.x,
              panY: pan.y,
            };
          }}
          onPointerMove={(event) => {
            const drag = dragRef.current;
            if (!drag) return;
            setPan({
              x: drag.panX + (event.clientX - drag.startX),
              y: drag.panY + (event.clientY - drag.startY),
            });
          }}
          onPointerUp={() => {
            dragRef.current = null;
          }}
          onPointerLeave={() => {
            dragRef.current = null;
          }}
        >
          <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
            {DISTRICT_SHAPES.map((shape) => {
              const count = districtCounts[shape.code];
              const isSelected = selected === shape.code;
              const label = districtCountLabel(shape.nameBn, count);
              return (
                <path
                  key={shape.code}
                  d={shape.d}
                  fill={districtFill(count)}
                  stroke={isSelected ? "#d4af37" : "#ffffff"}
                  strokeWidth={isSelected ? 3 : 1.1}
                  strokeLinejoin="round"
                  className="cursor-pointer transition-[fill] duration-150 hover:opacity-80 focus:outline-none"
                  role="button"
                  tabIndex={0}
                  aria-label={`${label}। বিবরণ দেখতে চাপ দিন`}
                  aria-pressed={isSelected}
                  onClick={() => select(shape.code)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      select(shape.code);
                    }
                  }}
                >
                  <title>{`${label} · ${shape.divisionBn} বিভাগ`}</title>
                </path>
              );
            })}
            {showLabels
              ? DISTRICT_SHAPES.map((shape) => (
                  <text
                    key={`label-${shape.code}`}
                    x={shape.labelX}
                    y={shape.labelY}
                    textAnchor="middle"
                    pointerEvents="none"
                    style={{
                      fontSize: compact ? 11 : 12,
                      fontWeight: 700,
                      fill: "#1c1c1c",
                      paintOrder: "stroke",
                      stroke: "#ffffff",
                      strokeWidth: 3,
                      strokeLinejoin: "round",
                    }}
                  >
                    {shape.nameBn}
                  </text>
                ))
              : null}
            {showLabels
              ? DISTRICT_SHAPES.map((shape) => (
                  <text
                    key={`count-${shape.code}`}
                    x={shape.labelX}
                    y={shape.labelY + (compact ? 12 : 14)}
                    textAnchor="middle"
                    pointerEvents="none"
                    style={{
                      fontSize: compact ? 10 : 11,
                      fontWeight: 800,
                      fill: "#0b532c",
                      paintOrder: "stroke",
                      stroke: "#ffffff",
                      strokeWidth: 3,
                      strokeLinejoin: "round",
                    }}
                  >
                    {districtCountBadge(districtCounts[shape.code])}
                  </text>
                ))
              : null}
          </g>
        </svg>

        <div className="absolute right-2 top-2 flex flex-col gap-1.5">
          <ActionButton
            aria-label="মানচিত্র বড় করুন"
            onClick={() => setZoom((value) => Math.min(3, value + 0.5))}
            className="min-h-11 min-w-11 rounded-lg border border-border-sage bg-white/95 text-emerald-deep shadow-sm hover:bg-sage"
          >
            <Icon name="add" size={20} />
          </ActionButton>
          <ActionButton
            aria-label="মানচিত্র ছোট করুন"
            onClick={() => {
              setZoom((value) => {
                const next = Math.max(1, value - 0.5);
                if (next === 1) setPan({ x: 0, y: 0 });
                return next;
              });
            }}
            className="min-h-11 min-w-11 rounded-lg border border-border-sage bg-white/95 text-emerald-deep shadow-sm hover:bg-sage"
          >
            <Icon name="remove" size={20} />
          </ActionButton>
          <ActionButton
            aria-label="মানচিত্র আগের অবস্থায় ফেরান"
            onClick={resetView}
            className="min-h-11 min-w-11 rounded-lg border border-border-sage bg-white/95 text-emerald-deep shadow-sm hover:bg-sage"
          >
            <Icon name="restart_alt" size={20} />
          </ActionButton>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-[#13753e]" aria-hidden="true" />৫ বা বেশি
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-[#a7e8a0]" aria-hidden="true" />
          ১–৪ (প্রকাশ নয়)
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="h-3 w-3 rounded-full bg-[#dbe7dd] ring-1 ring-border-sage"
            aria-hidden="true"
          />
          ০
        </span>
        <ActionButton
          onClick={() => setShowLabels((value) => !value)}
          className="ml-auto min-h-11 rounded-lg px-2 font-semibold text-emerald-deep hover:bg-sage"
        >
          <Icon name="label" size={16} />
          {showLabels ? "জেলার নাম লুকান" : "জেলার নাম দেখান"}
        </ActionButton>
      </div>

      {!hideDetail && selectedShape ? (
        <div
          className="mt-2 rounded-xl border border-gold bg-cream px-4 py-3"
          role="status"
          aria-live="polite"
        >
          <p className="flex items-center gap-2 font-bold text-emerald-deep">
            <Icon name="location_on" size={20} filled />
            {selectedShape.nameBn} জেলা
            <span className="text-sm font-semibold text-text-muted">
              {selectedShape.divisionBn} বিভাগ
            </span>
          </p>
          <p className="mt-1 text-sm leading-[1.7] text-ink">
            {districtCounts[selectedShape.code] === null
              ? "কিছু অংশগ্রহণ হয়েছে, তবে সংখ্যা ছোট (১–৪) বলে গোপনীয়তার জন্য প্রকাশ করা হচ্ছে না।"
              : !districtCounts[selectedShape.code]
                ? "আজ এখনো এই জেলা থেকে চেক-ইন আসেনি। প্রথমজন আপনিই হোন, ইনশাআল্লাহ।"
                : `আজ ${toBanglaDigits(districtCounts[selectedShape.code] ?? 0)} জন স্ব-প্রতিবেদিত চেক-ইন করেছেন — এটি যাচাইকৃত মসজিদ হাজিরা নয়।`}
          </p>
        </div>
      ) : null}
    </div>
  );
}
