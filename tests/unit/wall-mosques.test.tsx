import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WallClient } from "@/app/wall/WallClient";
import { MosquesClient } from "@/app/mosques/MosquesClient";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Pledge Wall client", () => {
  it("shows honest empty state when no public pledges", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        json: async () => ({ ok: true, mode: "supabase", entries: [] }),
      }))
    );
    render(<WallClient initialMode="supabase" />);
    expect(await screen.findByText(/এখনো কোনো প্রকাশ্য অঙ্গীকার নেই/)).toBeInTheDocument();
    expect(screen.getByText(/শিশুদের অঙ্গীকার কখনো এই দেয়ালে আসে না/)).toBeInTheDocument();
  });

  it("renders preset label entries with serial and district", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        json: async () => ({
          ok: true,
          mode: "supabase",
          entries: [
            {
              serialNumber: 7,
              label: "ফজরের পথিক",
              districtCode: "dhaka",
              startDate: "2026-12-21",
            },
          ],
        }),
      }))
    );
    render(<WallClient initialMode="supabase" />);
    expect(await screen.findByText("ফজরের পথিক")).toBeInTheDocument();
    expect(screen.getByText(/রিজালুল ফজর #৭/)).toBeInTheDocument();
  });
});

describe("Mosque search/filter", () => {
  it("filters by search text and shows verified badge", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        json: async () => ({
          ok: true,
          mode: "supabase",
          mosques: [
            {
              id: "1",
              nameBn: "তাজ জামে মসজিদ",
              districtCode: "dhaka",
              upazilaCode: "mohammadpur",
              areaLabelBn: "তাজমহল রোড",
            },
            {
              id: "2",
              nameBn: "শ্যামলী শাহী মসজিদ",
              districtCode: "dhaka",
              upazilaCode: "mohammadpur",
              areaLabelBn: "শ্যামলী",
            },
          ],
        }),
      }))
    );
    render(<MosquesClient initialMode="supabase" />);
    expect(await screen.findByText(/তাজ জামে মসজিদ/)).toBeInTheDocument();
    expect(screen.getAllByText("যাচাইকৃত").length).toBe(2);

    fireEvent.change(screen.getByLabelText(/নাম বা এলাকা দিয়ে খুঁজুন/), {
      target: { value: "শ্যামলী" },
    });
    await waitFor(() => expect(screen.queryByText(/তাজ জামে মসজিদ/)).not.toBeInTheDocument());
    expect(screen.getByText(/শ্যামলী শাহী মসজিদ/)).toBeInTheDocument();
  });
});
