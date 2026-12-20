/** Shared canvas helpers for client-side poster / card generation. */

export const COLORS = {
  deep: "#06231f",
  teal: "#0e463c",
  amber: "#d97706",
  amberSoft: "#fef3c7",
  paper: "#fffdf7",
  ink: "#1c2420",
} as const;

export function font(weight: number, size: number): string {
  return `${weight} ${size}px "Noto Sans Bengali", sans-serif`;
}

/** Word-wrap text centred at x, starting at y. Returns the y after the last line. */
export function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  ctx.textAlign = "center";
  let cursor = y;
  for (const l of lines) {
    ctx.fillText(l, x, cursor);
    cursor += lineHeight;
  }
  return cursor;
}

export function downloadCanvas(canvas: HTMLCanvasElement, filename: string): void {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }, "image/png");
}
