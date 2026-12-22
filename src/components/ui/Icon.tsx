/**
 * Material Symbols icon, matching the Stitch HTML design exactly
 * (same icon names as code.html: mosque, search, schedule, …).
 * The font is loaded in the root layout from Google Fonts, exactly
 * as the design HTML does.
 */
export function Icon({
  name,
  size = 20,
  className = "",
  filled = false,
}: {
  name: string;
  size?: number;
  className?: string;
  filled?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`material-symbols-outlined ${className}`}
      style={{
        fontSize: size,
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' 400, 'GRAD' 0, 'opsz' 24`,
      }}
    >
      {name}
    </span>
  );
}
