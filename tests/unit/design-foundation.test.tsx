import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Badge, buttonClass, Card, SectionHeading } from "@/components/ui/design";

afterEach(cleanup);

describe("design foundation (Phase 0)", () => {
  it("button variants use emerald/gold tokens with 44px targets", () => {
    expect(buttonClass("primary")).toContain("bg-emerald-deep");
    expect(buttonClass("primary")).toContain("min-h-11");
    expect(buttonClass("gold")).toContain("bg-gold");
    expect(buttonClass("gold")).toContain("text-ink");
  });

  it("badges carry Bangla labels, never colour alone", () => {
    render(
      <>
        <Badge kind="verified" />
        <Badge kind="pending" />
        <Badge kind="unverified" />
      </>
    );
    expect(screen.getByText("যাচাইকৃত")).toBeInTheDocument();
    expect(screen.getByText("মূল্যায়নাধীন")).toBeInTheDocument();
    expect(screen.getByText("অযাচাইকৃত")).toBeInTheDocument();
  });

  it("card and section heading render warm copy", () => {
    render(
      <Card tone="cream">
        <SectionHeading eyebrow="ভালো কাজের শুরু" title="ফজরের আলোয় জাগুক বাংলাদেশ">
          <p>নিজের ও আপনজনের পরকালের জন্য।</p>
        </SectionHeading>
      </Card>
    );
    expect(screen.getByRole("heading", { name: "ফজরের আলোয় জাগুক বাংলাদেশ" })).toBeInTheDocument();
    expect(screen.getByText(/আপনজনের পরকালের জন্য/)).toBeInTheDocument();
  });
});
