import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BangladeshVectorMap,
  districtCountLabel,
  districtCountBadge,
  districtFill,
} from "@/components/map/BangladeshVectorMap";
import { DISTRICT_SHAPES } from "@/lib/bangladesh-map-data";
import { DISTRICTS } from "@/lib/districts";

afterEach(cleanup);

describe("Bangladesh vector map data", () => {
  it("has exactly 64 shapes whose codes match DISTRICTS", () => {
    expect(DISTRICT_SHAPES).toHaveLength(64);
    expect(new Set(DISTRICT_SHAPES.map((shape) => shape.code))).toEqual(
      new Set(DISTRICTS.map((district) => district.code))
    );
    for (const shape of DISTRICT_SHAPES) {
      expect(shape.d.length).toBeGreaterThan(50);
      expect(shape.nameBn.length).toBeGreaterThan(0);
    }
  });

  it("colours by honest participation bands with suppression", () => {
    expect(districtFill(undefined)).toBe("#dbe7dd");
    expect(districtFill(0)).toBe("#dbe7dd");
    expect(districtFill(null)).toBe("#a7e8a0");
    expect(districtFill(5)).toBe("#2fbf5a");
    expect(districtFill(25)).toBe("#0b532c");
  });

  it("never exposes an exact suppressed count", () => {
    expect(districtCountLabel("ঢাকা", null)).toContain("প্রকাশ নয়");
    expect(districtCountLabel("ঢাকা", null)).not.toMatch(/: [০-৯] জন/);
    expect(districtCountLabel("ঢাকা", 7)).toContain("৭ জন");
    expect(districtCountLabel("ঢাকা", 0)).toContain("আসেনি");
    expect(districtCountBadge(null)).toBe("১–৪ · প্রকাশ নয়");
    expect(districtCountBadge(0)).toBe("০");
    expect(districtCountBadge(undefined)).toBe("০");
    expect(districtCountBadge(12)).toBe("১২");
  });
});

describe("BangladeshVectorMap", () => {
  it("renders 64 district paths and reports selection", () => {
    const onSelect = vi.fn();
    const { container } = render(
      <BangladeshVectorMap
        districtCounts={{ dhaka: 12, sylhet: null }}
        onSelect={onSelect}
        hideDetail
      />
    );
    expect(container.querySelectorAll("path")).toHaveLength(64);
    fireEvent.click(screen.getByLabelText(/ঢাকা: ১২ জন/));
    expect(onSelect).toHaveBeenCalledWith("dhaka");
  });

  it("shows honest detail for a suppressed district on click", () => {
    render(<BangladeshVectorMap districtCounts={{ sylhet: null }} compact />);
    fireEvent.click(screen.getByLabelText(/সিলেট: ১–৪ জন/));
    expect(screen.getByText(/সিলেট জেলা/)).toBeInTheDocument();
    expect(screen.getByText(/প্রকাশ করা হচ্ছে না/)).toBeInTheDocument();
  });
});
