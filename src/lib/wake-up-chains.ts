/**
 * Device-local Wake-Up Chains (Module 8). Chains live only in this
 * device's localStorage: no names of other people, no phone numbers,
 * no contacts are collected or sent anywhere. An invite link carries
 * only the chain name/type/reminder time the creator chose to share.
 */
export type ChainType = "family" | "relatives" | "friends" | "mosque";

export const CHAIN_TYPE_LABELS: Record<ChainType, string> = {
  family: "পরিবার",
  relatives: "আত্মীয়স্বজন",
  friends: "বন্ধুমহল",
  mosque: "মসজিদের সাথী",
};

export interface WakeUpChain {
  id: string;
  name: string;
  type: ChainType;
  reminderTime: string;
  reminderNote: string;
  createdAt: string;
  joinedViaInvite: boolean;
}

const STORAGE_KEY = "rijalul-fajr-wake-up-chains";

export function sanitizeChain(input: unknown): WakeUpChain | null {
  if (!input || typeof input !== "object") return null;
  const row = input as Record<string, unknown>;
  const name = String(row.name ?? "")
    .trim()
    .slice(0, 60);
  const type = String(row.type ?? "family") as ChainType;
  if (name.length < 2 || !(type in CHAIN_TYPE_LABELS)) return null;
  const reminderTime = /^\d{2}:\d{2}$/.test(String(row.reminderTime ?? ""))
    ? String(row.reminderTime)
    : "05:00";
  return {
    id: String(row.id ?? "").slice(0, 64) || `chain-${name}`,
    name,
    type,
    reminderTime,
    reminderNote: String(row.reminderNote ?? "")
      .trim()
      .slice(0, 200),
    createdAt: String(row.createdAt ?? ""),
    joinedViaInvite: row.joinedViaInvite === true,
  };
}

export function loadChains(storage: Pick<Storage, "getItem">): WakeUpChain[] {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeChain).filter((chain): chain is WakeUpChain => chain !== null);
  } catch {
    return [];
  }
}

export function saveChains(storage: Pick<Storage, "setItem">, chains: WakeUpChain[]): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(chains));
  } catch {
    // Storage full/blocked — chains simply stay in memory this visit.
  }
}

export function buildChainInviteUrl(origin: string, chain: WakeUpChain): string {
  const params = new URLSearchParams({
    chain: chain.name,
    type: chain.type,
    time: chain.reminderTime,
  });
  return `${origin.replace(/\/+$/, "")}/wake-up?${params.toString()}`;
}

export function parseChainInvite(search: string): WakeUpChain | null {
  const params = new URLSearchParams(search);
  const name = params.get("chain");
  if (!name) return null;
  return sanitizeChain({
    id: `invite-${name}-${params.get("time") ?? ""}`,
    name,
    type: params.get("type") ?? "family",
    reminderTime: params.get("time") ?? "05:00",
    reminderNote: "",
    createdAt: "",
    joinedViaInvite: true,
  });
}
