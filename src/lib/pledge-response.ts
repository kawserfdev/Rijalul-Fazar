/**
 * Pledge API response shaping with child-metadata suppression.
 *
 * Master plan child rules: a child_with_guardian pledge never exposes a
 * public/shareable serial, and the child's district/upazila/date never
 * appear in a public response. This applies in demo mode too — no preview
 * serial for children. Adult/guardian flows are unchanged.
 */
export type PledgeResponseBody = {
  mode: "demo" | "supabase";
  serialLabel: string | null;
  isPreviewSerial: boolean;
  startDate: string | null;
};

export function buildPledgeResponse(args: {
  mode: "demo" | "supabase";
  participantGroup: string;
  serialLabel: string;
  isPreviewSerial: boolean;
  startDate: string;
}): PledgeResponseBody {
  if (args.participantGroup === "child_with_guardian") {
    return {
      mode: args.mode,
      serialLabel: null,
      isPreviewSerial: false,
      startDate: null,
    };
  }
  return {
    mode: args.mode,
    serialLabel: args.serialLabel,
    isPreviewSerial: args.isPreviewSerial,
    startDate: args.startDate,
  };
}
