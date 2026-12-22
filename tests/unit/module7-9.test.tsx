import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FajrKitClient } from "@/app/fajrkit/FajrKitClient";
import {
  parseSafetyChecklist,
  safetyProgress,
  SAFETY_CHECKLIST_ITEMS,
  toggleSafetyItem,
} from "@/lib/safety-checklist";

afterEach(cleanup);

describe("Module 7 FajrKit", () => {
  it("renders tool cards, notice editor, banner maker and printing guide", () => {
    render(<FajrKitClient initialMosqueName="তাজ জামে মসজিদ" />);
    expect(screen.getByRole("heading", { name: /ফজরকিট/ })).toBeInTheDocument();
    expect(screen.getByLabelText("নোটিশের প্রিভিউ")).toBeInTheDocument();
    expect(screen.getByLabelText("ব্যানারের প্রিভিউ")).toBeInTheDocument();
    expect(screen.getAllByText(/প্রিন্টিং ও ব্যবহার নির্দেশিকা/).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /কাস্টম নোটিশ ডাউনলোড/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: /কার্ড ডাউনলোড/ })).toBeInTheDocument();
  });
});

describe("Module 9 safety checklist logic", () => {
  it("parses only known ids and survives corrupt storage", () => {
    expect(parseSafetyChecklist(null)).toEqual([]);
    expect(parseSafetyChecklist("not-json")).toEqual([]);
    expect(parseSafetyChecklist(JSON.stringify(["early-sleep", "child-name", 3]))).toEqual([
      "early-sleep",
    ]);
  });

  it("toggles and reports honest progress", () => {
    const one = toggleSafetyItem([], "early-sleep");
    expect(one).toEqual(["early-sleep"]);
    expect(toggleSafetyItem(one, "early-sleep")).toEqual([]);
    const all = SAFETY_CHECKLIST_ITEMS.map((item) => item.id);
    expect(safetyProgress(all).complete).toBe(true);
    expect(safetyProgress(one).done).toBe(1);
  });

  it("checklist ticks persist on device only", async () => {
    const { SafetyChecklist } = await import("@/app/safety/SafetyClient");
    render(<SafetyChecklist />);
    const box = screen.getByLabelText(/ইশার পর তাড়াতাড়ি ঘুমানোর/);
    fireEvent.click(box);
    expect(window.localStorage.getItem("rijalul-fajr:safety-checklist:v1")).toContain(
      "early-sleep"
    );
    window.localStorage.clear();
  });
});
