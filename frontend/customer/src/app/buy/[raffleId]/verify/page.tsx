"use client";
import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { api, type CheckoutOrder, type PaymentInstructions, type Ticket } from "@/lib/api-client";

function VerifyContent() {
  const params = useSearchParams();
  const orderId = params.get("orderId");
  const router = useRouter();

  const [reference, setReference] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);
  const [copiedMethod, setCopiedMethod] = useState<string | null>(null);
  const [paymentInstructions, setPaymentInstructions] = useState<PaymentInstructions | null>(null);
  const [order, setOrder] = useState<CheckoutOrder | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);

  useEffect(() => {
    if (!orderId) return;
    if (!localStorage.getItem("token")) {
      router.replace("/login");
      return;
    }
    api.getOrder(orderId)
      .then(setOrder)
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "Could not load your order");
      });
    api.paymentInstructions()
      .then((instructions) => {
        setPaymentInstructions(instructions);
        setPaymentMethod(instructions.methods[0]?.id ?? "");
      })
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "Could not load payment instructions");
      });
  }, [orderId, router]);

  // OCR: extract reference from an uploaded screenshot
  async function handleScreenshot(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofFile(file);
    setExtracting(true);
    setError(null);
    setOcrNotice(null);
    try {
      // Use Tesseract.js in the browser
      const Tesseract = await import("tesseract.js");
      const { data } = await Tesseract.recognize(file, "eng");
      const match = data.text.match(/\b(FT[A-Z0-9]{8,12}|CE[0-9]{6,12})\b/i);
      if (match) {
        setReference(match[1].toUpperCase());
        setOcrNotice(null);
      } else {
        setOcrNotice("Could not read the transaction reference. You can enter it manually if available.");
      }
    } catch {
      setOcrNotice("Could not read the screenshot. You can enter the reference manually if available.");
    } finally {
      setExtracting(false);
    }
  }

  async function copyPaymentNumber(methodId: string, accountNumber: string) {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopiedMethod(methodId);
      setError(null);
    } catch {
      setError("Could not copy the payment number. Please select and copy it manually.");
    }
  }

  async function handleSubmitProof(e: React.FormEvent) {
    e.preventDefault();
    if (!orderId || !proofFile || !paymentMethod) return;
    setError(null);
    setSubmitting(true);
    try {
      await api.submitPaymentProof(orderId, paymentMethod, proofFile, reference);
      setOrder((current) => current ? { ...current, status: "review", paymentMethod } : current);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (!orderId) {
    return (
      <div className="text-center text-red-600 p-8">
        Missing order. Go back and start again.
      </div>
    );
  }

  if (order?.status === "review") {
    return (
      <div className="bg-white rounded-xl shadow p-6 max-w-lg w-full">
        <div className="text-center mb-6">
          <div className="text-5xl mb-2">🕒</div>
          <h1 className="text-2xl font-bold">Payment submitted</h1>
          <p className="text-gray-600 text-sm">Your proof is waiting for admin review. Tickets are issued after approval.</p>
        </div>
        <Link
          href="/my-tickets"
          className="block w-full text-center bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg"
        >
          Check My Tickets
        </Link>
      </div>
    );
  }

  if (order?.status === "paid") {
    return (
      <div className="bg-white rounded-xl shadow p-6 max-w-lg w-full text-center">
        <h1 className="text-2xl font-bold">Payment approved</h1>
        <p className="mt-2 text-sm text-gray-600">Your tickets are ready.</p>
        <Link href="/my-tickets" className="mt-5 block w-full rounded-lg bg-blue-600 py-3 font-semibold text-white">
          View My Tickets
        </Link>
      </div>
    );
  }

  if (order?.status === "failed" || order?.status === "expired") {
    return (
      <div className="bg-white rounded-xl shadow p-6 max-w-lg w-full text-center">
        <h1 className="text-2xl font-bold">Order {order.status}</h1>
        <p className="mt-2 text-sm text-gray-600">Start a new order to purchase tickets.</p>
        <Link href="/" className="mt-5 block w-full rounded-lg bg-blue-600 py-3 font-semibold text-white">
          ዕጣዎችን ያስሱ
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow p-6 max-w-lg w-full">
      <h1 className="text-2xl font-bold mb-2">Confirm Payment</h1>
      <p className="text-sm text-gray-600 mb-6">
        Pay the exact order total using one of the payment methods, then upload your payment screenshot.
      </p>

      {order && (
        <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Order summary</p>
              <p className="mt-1 font-semibold text-slate-900">{order.raffle.title}</p>
              <p className="mt-1 text-sm text-slate-600">{order.quantity} {order.quantity === 1 ? "ticket" : "tickets"}</p>
            </div>
            <p className="whitespace-nowrap text-lg font-bold text-slate-950">
              {Number(order.amount).toLocaleString()} ETB
            </p>
          </div>
          <p className="mt-3 border-t border-slate-200 pt-3 text-xs text-slate-500">
            Order expires 15 minutes after it was created.
          </p>
        </div>
      )}

      {!order && !error && (
        <p className="mb-4 text-sm text-slate-500">Loading order details…</p>
      )}

      <p className="mb-4 text-xs text-slate-500">
        Confirm the recipient details in your banking app before sending payment.
      </p>

      {error && (
        <div className="bg-red-50 text-red-700 text-sm p-3 rounded mb-4">
          {error}
        </div>
      )}
      {ocrNotice && !error && (
        <p className="mb-4 text-sm text-slate-600">{ocrNotice}</p>
      )}

      {!paymentInstructions && !error && (
        <p className="mb-4 text-sm text-slate-500">Loading payment methods…</p>
      )}
      {paymentInstructions?.methods.length === 0 && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          No payment methods are configured yet. Please contact the ዕጣ administrator.
        </p>
      )}

      <form onSubmit={handleSubmitProof} className="space-y-4">
        <fieldset>
          <legend className="mb-2 block text-sm font-medium">Payment method</legend>
          <div className="space-y-2">
            {paymentInstructions?.methods.map((method) => {
              const selected = paymentMethod === method.id;
              const accountNumber = method.accountNumber;
              return (
                <div
                  key={method.id}
                  className={`rounded-lg border p-3 ${
                    selected ? "border-blue-600 bg-blue-50" : "border-slate-200"
                  }`}
                >
                  <label className="block cursor-pointer">
                    <span className="flex items-center gap-2 font-semibold">
                      <input
                        type="radio"
                        name="payment-method"
                        value={method.id}
                        checked={selected}
                        onChange={() => setPaymentMethod(method.id)}
                      />
                      {method.label}
                    </span>
                    <span className="mt-1 block pl-6 text-sm text-slate-700">{method.recipientName}</span>
                  </label>
                  {accountNumber && (
                    <div className="mt-1 flex items-center justify-between gap-3 pl-6">
                      <span className="font-mono text-sm text-slate-700">{accountNumber}</span>
                      <button
                        type="button"
                        onClick={() => copyPaymentNumber(method.id, accountNumber)}
                        className="shrink-0 rounded border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-white"
                      >
                        {copiedMethod === method.id ? "Copied" : "Copy"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="payment-reference" className="block text-sm font-medium mb-2">
            Transaction reference (optional)
          </label>
          <input
            id="payment-reference"
            type="text"
            placeholder="Enter the reference shown on your receipt"
            value={reference}
            onChange={(e) => {
              setReference(e.target.value.toUpperCase());
              if (e.target.value.trim()) setOcrNotice(null);
            }}
            autoComplete="off"
            className="w-full border rounded-lg px-3 py-2 font-mono"
          />
        </div>

        <div>
          <label htmlFor="payment-screenshot" className="block text-sm font-medium mb-2">
            Payment screenshot
          </label>
          <input
            id="payment-screenshot"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleScreenshot}
            required
            className="block w-full text-sm"
          />
          {proofFile && <p className="mt-1 text-xs text-slate-500">{proofFile.name}</p>}
          {extracting && (
            <p className="text-xs text-blue-600 mt-1">Reading screenshot...</p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting || !proofFile || !paymentMethod || !order || order.status !== "pending"}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg disabled:opacity-50"
        >
          {submitting ? "Submitting proof..." : "Submit for Review"}
        </button>
      </form>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <Suspense fallback={<div>Loading...</div>}>
        <VerifyContent />
      </Suspense>
    </main>
  );
}
