import { describe, expect, it } from "vitest";
import {
  isModerationDecision,
  isModerationTable,
  shapeModerationItem,
} from "@/lib/moderation-inbox";
import {
  buildChainInviteUrl,
  loadChains,
  parseChainInvite,
  sanitizeChain,
  saveChains,
} from "@/lib/wake-up-chains";

describe("moderation inbox shaping", () => {
  it("shapes reports/suggestions/escalations without child data", () => {
    const report = shapeModerationItem("content_reports", {
      id: "1",
      serial_number: 7,
      reason: "privacy",
      note: "দেখুন",
      created_at: "2026-12-22",
    });
    expect(report.kindLabel).toContain("রিপোর্ট");
    expect(report.title).toContain("#7");
    const esc = shapeModerationItem("safety_escalations", {
      id: "2",
      category: "unsafe_practice",
      mosque_name: "তাজ জামে",
      details: "বিস্তারিত",
      created_at: "2026-12-22",
    });
    expect(esc.title).toContain("তাজ জামে");
    expect(isModerationTable("content_reports")).toBe(true);
    expect(isModerationTable("pledges")).toBe(false);
    expect(isModerationDecision("reviewed")).toBe(true);
    expect(isModerationDecision("published")).toBe(false);
  });
});

describe("device-local wake-up chains", () => {
  it("round-trips through storage and strips junk", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    const chain = sanitizeChain({
      id: "c1",
      name: "আমাদের পরিবার",
      type: "family",
      reminderTime: "05:00",
      phone: "01700000000",
    })!;
    saveChains(storage, [chain]);
    const loaded = loadChains(storage);
    expect(loaded).toHaveLength(1);
    expect(JSON.stringify(loaded)).not.toContain("01700000000");
    expect(sanitizeChain({ name: "x", type: "family" })).toBeNull();
  });

  it("invite link carries only name/type/time and parses back", () => {
    const chain = sanitizeChain({
      id: "c2",
      name: "ফজরের সাথী",
      type: "friends",
      reminderTime: "04:50",
    })!;
    const url = buildChainInviteUrl("https://example.com/", chain);
    const parsed = parseChainInvite(new URL(url).search);
    expect(parsed?.name).toBe("ফজরের সাথী");
    expect(parsed?.joinedViaInvite).toBe(true);
    expect(parseChainInvite("")).toBeNull();
  });
});
