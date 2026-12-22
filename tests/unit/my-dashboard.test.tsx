import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/my/actions", () => ({
  linkPledgeAction: vi.fn(async () => undefined),
  recordCheckinAction: vi.fn(async () => undefined),
  logoutAction: vi.fn(async () => undefined),
}));
import { MyClient } from "@/app/my/MyClient";
import {
  loadDevicePledge,
  recordDeviceCheckin,
  saveDevicePledge,
  todayLocalIso,
} from "@/lib/device-dashboard";

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(cleanup);

function daysAgoIso(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return todayLocalIso(date);
}

describe("MyClient (device dashboard)", () => {
  it("shows an honest empty state with a pledge CTA when nothing is stored", async () => {
    render(<MyClient />);
    expect(await screen.findByText("এই device-এ কোনো অঙ্গীকার পাওয়া যায়নি")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "অঙ্গীকার করুন" })).toHaveAttribute("href", "/pledge");
    expect(screen.getByText(/আজ এখনো এই device থেকে চেক-ইন করা হয়নি/)).toBeInTheDocument();
    expect(screen.getByText(/স্ব-প্রতিবেদিত/)).toBeInTheDocument();
  });

  it("shows day progress, serial, card download and today's check-in", async () => {
    saveDevicePledge({
      participantGroup: "youth",
      startDate: daysAgoIso(9), // today is day 10
      serialLabel: "রিজালুল ফজর #৭",
      isPreviewSerial: false,
      label: "ফজরের পথিক",
      districtCode: "dhaka",
    });
    recordDeviceCheckin();
    render(<MyClient />);

    expect(await screen.findByText(/আজ ১০তম দিন/)).toBeInTheDocument();
    expect(screen.getByText(/আপনার সিরিয়াল: রিজালুল ফজর #৭/)).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "10");
    expect(screen.getByText(/বাকি ৩০ দিন/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "কার্ড আবার ডাউনলোড করুন (PNG)" })).toBeInTheDocument();
    expect(screen.getByText(/আজকের স্ব-প্রতিবেদিত চেক-ইন এই device-এ করা আছে/)).toBeInTheDocument();
  });

  it("shows a guardian view for a child pledge with no serial anywhere", async () => {
    saveDevicePledge({
      participantGroup: "child_with_guardian",
      startDate: daysAgoIso(2),
      serialLabel: "রিজালুল ফজর #৯৯",
      isPreviewSerial: false,
      label: "কিশোর মুসল্লি",
      districtCode: "dhaka",
    });
    render(<MyClient />);

    expect(await screen.findByText(/শিশুদের সিরিয়াল সংরক্ষণ বা প্রকাশ করা হয় না/)).toBeInTheDocument();
    expect(screen.getByText(/আজ ৩তম দিন/)).toBeInTheDocument();
    expect(screen.queryByText(/৯৯/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "কার্ড আবার ডাউনলোড করুন (PNG)" })
    ).not.toBeInTheDocument();
  });

  it("clears device data only after inline confirmation", async () => {
    saveDevicePledge({
      participantGroup: "adult",
      startDate: daysAgoIso(0),
      serialLabel: "রিজালুল ফজর #৩",
      isPreviewSerial: false,
      label: null,
      districtCode: "dhaka",
    });
    render(<MyClient />);

    fireEvent.click(await screen.findByRole("button", { name: "এই device-এর তথ্য মুছুন" }));
    expect(await screen.findByText(/নিশ্চিত তো\?/)).toBeInTheDocument();
    // Not cleared yet.
    expect(loadDevicePledge()).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "হ্যাঁ, মুছে ফেলুন" }));
    await waitFor(() =>
      expect(screen.getByText("এই device-এ কোনো অঙ্গীকার পাওয়া যায়নি")).toBeInTheDocument()
    );
    expect(loadDevicePledge()).toBeNull();
    expect(screen.getByText("তথ্য মুছে ফেলা হয়েছে")).toBeInTheDocument();
  });
});
