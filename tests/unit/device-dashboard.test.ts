import { beforeEach, describe, expect, it } from "vitest";
import {
  clearDeviceDashboardData,
  DEVICE_CHECKIN_KEY,
  DEVICE_PLEDGE_KEY,
  loadDeviceCheckin,
  loadDevicePledge,
  pledgeProgress,
  recordDeviceCheckin,
  saveDevicePledge,
  todayLocalIso,
} from "@/lib/device-dashboard";

beforeEach(() => {
  window.localStorage.clear();
});

describe("device pledge storage", () => {
  it("round-trips a non-child pledge with serial, label and district", () => {
    saveDevicePledge({
      participantGroup: "youth",
      startDate: "2026-12-21",
      serialLabel: "রিজালুল ফজর #১",
      isPreviewSerial: false,
      label: "ফজরের পথিক",
      districtCode: "dhaka",
    });
    expect(loadDevicePledge()).toEqual({
      version: 1,
      participantGroup: "youth",
      startDate: "2026-12-21",
      serialLabel: "রিজালুল ফজর #১",
      isPreviewSerial: false,
      label: "ফজরের পথিক",
      districtCode: "dhaka",
    });
  });

  it("never stores a child serial, label or district", () => {
    const saved = saveDevicePledge({
      participantGroup: "child_with_guardian",
      startDate: null, // server never returns a child date
      serialLabel: "রিজালুল ফজর #৯৯",
      isPreviewSerial: true,
      label: "কিশোর মুসল্লি",
      districtCode: "dhaka",
    });
    expect(saved?.serialLabel).toBeNull();
    expect(saved?.label).toBeNull();
    expect(saved?.districtCode).toBeNull();
    expect(saved?.startDate).toBe(todayLocalIso());
    const stored = window.localStorage.getItem(DEVICE_PLEDGE_KEY) ?? "";
    expect(stored).not.toContain("৯৯");
    expect(stored).not.toContain("dhaka");
    expect(loadDevicePledge()?.serialLabel).toBeNull();
  });

  it("strips child metadata from a tampered stored record on load", () => {
    window.localStorage.setItem(
      DEVICE_PLEDGE_KEY,
      JSON.stringify({
        version: 1,
        participantGroup: "child_with_guardian",
        startDate: "2026-12-21",
        serialLabel: "রিজালুল ফজর #৫",
        isPreviewSerial: false,
        label: "ফজরের পথিক",
        districtCode: "dhaka",
      })
    );
    const loaded = loadDevicePledge();
    expect(loaded?.serialLabel).toBeNull();
    expect(loaded?.label).toBeNull();
    expect(loaded?.districtCode).toBeNull();
    expect(loaded?.startDate).toBe("2026-12-21");
  });

  it("returns null for missing, corrupt or invalid records", () => {
    expect(loadDevicePledge()).toBeNull();
    window.localStorage.setItem(DEVICE_PLEDGE_KEY, "not-json");
    expect(loadDevicePledge()).toBeNull();
    window.localStorage.setItem(
      DEVICE_PLEDGE_KEY,
      JSON.stringify({ version: 1, participantGroup: "alien", startDate: "2026-12-21" })
    );
    expect(loadDevicePledge()).toBeNull();
    window.localStorage.setItem(
      DEVICE_PLEDGE_KEY,
      JSON.stringify({ version: 1, participantGroup: "youth", startDate: "2026-02-30" })
    );
    expect(loadDevicePledge()).toBeNull();
  });
});

describe("device check-in storage", () => {
  it("records and loads today's self-reported check-in date only", () => {
    recordDeviceCheckin();
    expect(loadDeviceCheckin()).toEqual({ version: 1, lastCheckinDate: todayLocalIso() });
    expect(window.localStorage.getItem(DEVICE_CHECKIN_KEY)).not.toContain("district");
  });

  it("clear removes pledge and check-in records", () => {
    saveDevicePledge({
      participantGroup: "adult",
      startDate: "2026-12-21",
      serialLabel: "রিজালুল ফজর #২",
      isPreviewSerial: false,
      label: null,
      districtCode: "dhaka",
    });
    recordDeviceCheckin();
    clearDeviceDashboardData();
    expect(loadDevicePledge()).toBeNull();
    expect(loadDeviceCheckin()).toBeNull();
  });
});

describe("pledgeProgress", () => {
  it("counts the start date as day 1 of 40", () => {
    const progress = pledgeProgress("2026-12-21", "2026-12-21");
    expect(progress.dayNumber).toBe(1);
    expect(progress.totalDays).toBe(40);
    expect(progress.remainingDays).toBe(39);
    expect(progress.isComplete).toBe(false);
    expect(progress.endDate).toBe("2027-01-29");
  });

  it("reports mid-way and final day correctly", () => {
    expect(pledgeProgress("2026-12-21", "2027-01-09").dayNumber).toBe(20);
    const last = pledgeProgress("2026-12-21", "2027-01-29");
    expect(last.dayNumber).toBe(40);
    expect(last.remainingDays).toBe(0);
    expect(last.percent).toBe(100);
    expect(last.isComplete).toBe(true);
  });

  it("caps beyond day 40 and handles a future start date", () => {
    const beyond = pledgeProgress("2026-12-21", "2027-03-01");
    expect(beyond.dayNumber).toBe(40);
    expect(beyond.isComplete).toBe(true);
    const future = pledgeProgress("2026-12-25", "2026-12-21");
    expect(future.dayNumber).toBe(0);
    expect(future.remainingDays).toBe(40);
    expect(future.isComplete).toBe(false);
  });
});
