import { defaultClient, fetchBeacon } from "drand-client";
import { randomService } from "../_src/services/random.service";

jest.mock("drand-client", () => ({
  defaultClient: jest.fn(),
  fetchBeacon: jest.fn(),
}));

describe("randomService", () => {
  afterEach(() => jest.clearAllMocks());

  it("returns randomness and verification material from the verified default-chain beacon", async () => {
    const client = {};
    const beacon = {
      round: 6_697_471,
      randomness: "71f9f6d27473505b6f45e719dcdf6d24c82abd2cc203d7c569ab008f33713aea",
      signature:
        "8b80b4761bf10530c831b985e916b52e237f59adc2441e4fb6c57444a44677c2940c437d5369d184db9b16b7258c6816199361a8846eb290df9c23eb62204d1624783ea6afecc3d3c210af916e0e2a2ff1f109db6c152a244a8e66ee48053fe1",
      previous_signature:
        "a9d62728080bb42f1c661053e01decbd50976d039b4e7c99e9476d4a578d982df6c4186150cfa6822430edab91d3a0fa1308b566b0f12adf8efba0d87e25c025e2c7a966c2c736400e0d38c429e1df3726a5228dd94a5977834e34f9ed68e433",
    };
    jest.mocked(defaultClient).mockReturnValue(client as never);
    jest.mocked(fetchBeacon).mockResolvedValue(beacon as never);

    await expect(randomService.fetch()).resolves.toEqual({
      value: BigInt(`0x${beacon.randomness}`),
      source: "drand:8990e7a9aaed2ffed73dbd7092123d6f289930540d7651336225dc172e51b2ce",
      signature: beacon.signature,
      round: beacon.round,
      randomness: beacon.randomness,
      previousSignature: beacon.previous_signature,
    });
    expect(fetchBeacon).toHaveBeenCalledWith(client);
  });

  it("rejects a beacon without the chained signature required by the pinned network", async () => {
    jest.mocked(defaultClient).mockReturnValue({} as never);
    jest.mocked(fetchBeacon).mockResolvedValue({
      round: 1,
      randomness: "00",
      signature: "signature",
    } as never);

    await expect(randomService.fetch())
      .rejects.toThrow("drand returned a beacon without its chained signature");
  });
});
