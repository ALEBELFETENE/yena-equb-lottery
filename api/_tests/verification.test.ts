import axios from "axios";
import { verificationService } from "../_src/services/verification.service";

describe("Telebirr receipt verification", () => {
  afterEach(() => jest.restoreAllMocks());

  it("accepts a receipt confirming the reference and exact order amount", async () => {
    jest.spyOn(axios, "get").mockResolvedValue({
      data: "<html>Transaction FT1234567890 Amount: 1,250.00 ETB<table><tr><td>To</td><td>Raffle System</td></tr></table></html>",
    });

    await expect(verificationService.verifyTelebirr({
      reference: "FT1234567890",
      expectedAmount: 1250,
    })).resolves.toMatchObject({
      ok: true,
      transactionRef: "FT1234567890",
      paidAmount: 1250,
      receiverName: "Raffle System",
    });
  });

  it("rejects a receipt paid to a different receiver", async () => {
    jest.spyOn(axios, "get").mockResolvedValue({
      data: "<html>Transaction FT1234567890 Amount: 100.00 ETB<table><tr><td>To</td><td>Other Account</td></tr></table></html>",
    });

    await expect(verificationService.verifyTelebirr({
      reference: "FT1234567890",
      expectedAmount: 100,
    })).resolves.toMatchObject({ ok: false, receiverName: "Other Account", reason: "Receiver mismatch" });
  });

  it("rejects a receipt when the receiver cannot be identified", async () => {
    jest.spyOn(axios, "get").mockResolvedValue({
      data: "<html>Transaction FT1234567890 Amount: 100.00 ETB</html>",
    });

    await expect(verificationService.verifyTelebirr({
      reference: "FT1234567890",
      expectedAmount: 100,
    })).resolves.toMatchObject({ ok: false, receiverName: "Unknown", reason: "Receiver mismatch" });
  });

  it("matches the receiver name independent of case and extra whitespace", async () => {
    jest.spyOn(axios, "get").mockResolvedValue({
      data: "<html>Transaction FT1234567890 Amount: 100.00 ETB<table><tr><td>To</td><td>  RAFFLE   SYSTEM </td></tr></table></html>",
    });

    await expect(verificationService.verifyTelebirr({
      reference: "FT1234567890",
      expectedAmount: 100,
    })).resolves.toMatchObject({ ok: true, receiverName: "RAFFLE   SYSTEM" });
  });

  it("rejects a receipt page that does not confirm the requested reference", async () => {
    jest.spyOn(axios, "get").mockResolvedValue({
      data: "<html>Amount: 100.00 ETB</html>",
    });

    await expect(verificationService.verifyTelebirr({
      reference: "FT1234567890",
      expectedAmount: 100,
    })).rejects.toMatchObject({ status: 502 });
  });

  it("does not accept an overpayment as an exact payment", async () => {
    jest.spyOn(axios, "get").mockResolvedValue({
      data: "<html>Transaction FT1234567890 Amount: 101.00 ETB<table><tr><td>To</td><td>Raffle System</td></tr></table></html>",
    });

    await expect(verificationService.verifyTelebirr({
      reference: "FT1234567890",
      expectedAmount: 100,
    })).resolves.toMatchObject({ ok: false, reason: "Amount mismatch" });
  });

  it("rejects an unrecognized reference before requesting an external receipt", async () => {
    const request = jest.spyOn(axios, "get");

    await expect(verificationService.verifyTelebirr({
      reference: "not-a-reference",
      expectedAmount: 100,
    })).rejects.toMatchObject({ status: 400 });
    expect(request).not.toHaveBeenCalled();
  });
});
