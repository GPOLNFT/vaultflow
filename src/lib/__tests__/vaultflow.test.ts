import { describe, expect, it } from "vitest";
import {
  buildUserRealmPath,
  formatGnotFromUgnot,
  getNetworkConfig,
  getRealmGnowebUrl,
  getTxExplorerUrl,
} from "../network";
import { parseRenderOutput } from "../renderParser";
import {
  computeBpsSplit,
  encodeMilestoneLabels,
  isValidGnoAddress,
  parseGnotToUgnot,
} from "../validators";

describe("VaultFlow validators", () => {
  it("converts decimal GNOT strings to exact integer ugnot", () => {
    expect(parseGnotToUgnot("0.1")).toBe(100_000);
    expect(parseGnotToUgnot("0.000001")).toBe(1);
    expect(parseGnotToUgnot("12.345678")).toBe(12_345_678);
    expect(parseGnotToUgnot("0")).toBe(0);
    expect(parseGnotToUgnot("-5")).toBe(0);
    expect(parseGnotToUgnot("1.1234567")).toBe(0);
  });

  it("validates g1... bech32 addresses", () => {
    expect(isValidGnoAddress("g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry")).toBe(true);
    expect(isValidGnoAddress("g1invalid")).toBe(false);
    expect(isValidGnoAddress("")).toBe(false);
  });

  it("encodes milestone labels safely when labels contain commas", () => {
    expect(encodeMilestoneLabels(["Design, Wireframe", "Final Audit"])).toBe(
      "v2:Design, Wireframe\nFinal Audit"
    );
  });

  it("computes atomic zero-dust splits with remainder routed to recipient #0", () => {
    const res = computeBpsSplit(1001, [5000, 5000]);
    expect(res.valid).toBe(true);
    expect(res.payouts).toEqual([501, 500]);
    expect(res.remainder).toBe(1);
  });

  it("keeps split calculations exact near JavaScript's safe-integer limit", () => {
    const amount = Number.MAX_SAFE_INTEGER;
    const res = computeBpsSplit(amount, [5000, 5000]);
    expect(res.valid).toBe(true);
    expect(res.payouts[0] + res.payouts[1]).toBe(amount);
    expect(res.payouts[0]).toBe(4503599627370496);
    expect(res.payouts[1]).toBe(4503599627370495);
  });

  it("rejects invalid basis-point entries instead of silently calculating", () => {
    expect(computeBpsSplit(1000, [10000, 1]).payouts).toEqual([0, 0]);
    expect(computeBpsSplit(1000, [10000, 1]).valid).toBe(false);
    expect(computeBpsSplit(1000, [5000, 4000]).payouts).toEqual([0, 0]);
    expect(computeBpsSplit(1000, [10000]).payouts).toEqual([0]);
    expect(computeBpsSplit(1000, [10000, 0]).payouts).toEqual([0, 0]);
    expect(computeBpsSplit(0, [5000, 5000]).payouts).toEqual([0, 0]);
    expect(computeBpsSplit(-100, [5000, 5000]).payouts).toEqual([0, 0]);
  });

  it("formats large BigInt ugnot values without precision loss", () => {
    expect(formatGnotFromUgnot("9000000000000000001")).toBe("9,000,000,000,000.000001");
    expect(formatGnotFromUgnot("bad")).toBe("0");
  });

  it("resolves network URLs and realm paths for onyx-1 and gnoland-1 mainnet", () => {
    const onyx = getNetworkConfig("onyx-1");
    const mainnet = getNetworkConfig("gnoland-1");
    expect(onyx.chainId).toBe("onyx-1");
    expect(mainnet.chainId).toBe("gnoland-1");
    expect(mainnet.rpcUrl).toBe("https://rpc.gno.land:443");
    expect(buildUserRealmPath("g1abc", "onyx-1")).toBe("gno.land/r/g1abc/v6/vaultflow");
    expect(buildUserRealmPath("g1abc", "gnoland-1")).toBe("gno.land/r/g1abc/vaultflow");
    expect(getTxExplorerUrl("0x123", "gnoland-1")).toBe(
      "https://gnoscan.io/transactions/details?chainId=gnoland-1&txhash=0x123"
    );
    expect(getRealmGnowebUrl("gno.land/r/g1abc/vaultflow", "gnoland-1")).toBe(
      "https://gno.land/r/g1abc/vaultflow"
    );
  });
});

describe("parseRenderOutput", () => {
  it("parses stats, escrows, metadata, milestones, and split recipients", () => {
    const sample = `# VaultFlow 3.0

STATS:escrows=1|active=1|completed=0|splits=1|volume_ugnot=350000|locked_ugnot=150000|txs=4

## Escrows

| ID | Title | Client | Recipient | Arbiter | Released / Total (ugnot) | Status |
|---|---|---|---|---|---|---|
| #1 | Security Audit | \`g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry\` | \`g1y2r8sryuxhalyr785pthu77xh5gg6t9ft5vjaq\` | \`\` | 100000 / 250000 | Active |

## Escrow Metadata

| Escrow ID | Deadline Unix | Description | Dispute Reason |
|---|---|---|---|
| #1 | 1797881987 | Full review |  |

## Escrow Milestones

| Escrow ID | Index | Label | Amount (ugnot) | Status |
|---|---|---|---|---|
| #1 | 0 | Code Review | 100000 | Released |
| #1 | 1 | Final Report | 150000 | Funded |

## Revenue Splits

| ID | Title | Recipients | Distributed (ugnot) | Tx Count |
|---|---|---|---|---|
| #1 | Core Treasury | 2 | 100000 | 1 |

## Split Recipients

| Split ID | Recipient | Basis Points |
|---|---|---|
| #1 | \`g1s5utts6mltr965csn6v5h9rm8n8qsw7w8jzvry\` | 7000 |
| #1 | \`g1y2r8sryuxhalyr785pthu77xh5gg6t9ft5vjaq\` | 3000 |
`;
    const parsed = parseRenderOutput(sample);
    expect(parsed.stats?.lockedUgnot).toBe(150000);
    expect(parsed.escrows).toHaveLength(1);
    expect(parsed.escrows[0].milestones).toHaveLength(2);
    expect(parsed.escrows[0].milestones[0].status).toBe("Released");
    expect(parsed.splits[0].recipients[0].bps).toBe(7000);
  });

  it("handles empty or malformed render output gracefully", () => {
    expect(parseRenderOutput(undefined)).toEqual({ stats: null, escrows: [], splits: [] });
    expect(parseRenderOutput("invalid garbage")).toEqual({ stats: null, escrows: [], splits: [] });
  });
});
