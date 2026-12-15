import { describe, expect, it, jest } from "@jest/globals";
import { fetchBeacon, type ChainClient, type ChainInfo, type RandomnessBeacon } from "drand-client";

const chainInfo: ChainInfo = {
  public_key:
    "868f005eb8e6e4ca0a47c8a77ceaa5309a47978a7c71bc5cce96366b5d7a569937c529eeda66c7293784a9402801af31",
  period: 30,
  genesis_time: 1_595_431_050,
  hash: "8990e7a9aaed2ffed73dbd7092123d6f289930540d7651336225dc172e51b2ce",
  groupHash: "176f93498eac9ca337150b46d21dd58673ea4e3581185f869672e59fa4cb390a",
  schemeID: "pedersen-bls-chained",
  metadata: { beaconID: "default" },
};

const validBeacon: RandomnessBeacon = {
  round: 6_697_471,
  randomness: "71f9f6d27473505b6f45e719dcdf6d24c82abd2cc203d7c569ab008f33713aea",
  signature:
    "8b80b4761bf10530c831b985e916b52e237f59adc2441e4fb6c57444a44677c2940c437d5369d184db9b16b7258c6816199361a8846eb290df9c23eb62204d1624783ea6afecc3d3c210af916e0e2a2ff1f109db6c152a244a8e66ee48053fe1",
  previous_signature:
    "a9d62728080bb42f1c661053e01decbd50976d039b4e7c99e9476d4a578d982df6c4186150cfa6822430edab91d3a0fa1308b566b0f12adf8efba0d87e25c025e2c7a966c2c736400e0d38c429e1df3726a5228dd94a5977834e34f9ed68e433",
};

function clientFor(beacon: RandomnessBeacon): ChainClient {
  const chain = {
    baseUrl: "https://api.drand.sh",
    info: async () => chainInfo,
  };
  return {
    options: { disableBeaconVerification: false, noCache: false },
    latest: async () => beacon,
    get: async () => beacon,
    chain: () => chain,
  };
}

describe("drand beacon verification", () => {
  it("verifies a known default-chain signature offline", async () => {
    await expect(fetchBeacon(clientFor(validBeacon), validBeacon.round))
      .resolves.toEqual(validBeacon);
  });

  it("rejects a beacon whose signature has been changed", async () => {
    const corrupted: RandomnessBeacon = {
      ...validBeacon,
      signature: `${validBeacon.signature[0] === "0" ? "1" : "0"}${validBeacon.signature.slice(1)}`,
    };
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(fetchBeacon(clientFor(corrupted), corrupted.round))
      .rejects.toThrow("The beacon retrieved was not valid!");
    errorSpy.mockRestore();
  });
});
