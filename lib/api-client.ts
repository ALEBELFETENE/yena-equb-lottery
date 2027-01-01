const API_URL = "";

export type Raffle = {
  id: string;
  title: string;
  description?: string | null;
  itemType: "car" | "house" | "birr";
  itemDetails: Record<string, unknown>;
  ticketPrice: string;
  totalTickets: number;
  ticketsSold?: number;
  remaining?: number;
  status: string;
  salesEndAt: string;
  drawAt?: string | null;
  createdAt: string;
};

export type PublicWinner = {
  id: string;
  title: string;
  itemType: "car" | "house" | "birr";
  winnerTicket: string;
  executedAt: string;
};

export type Order = {
  id: string;
  raffleId: string;
  quantity: number;
  amount: string;
  status: "pending" | "review" | "paid" | "failed" | "expired";
  paymentMethod?: string | null;
};

export type CheckoutOrder = Order & {
  createdAt: string;
  raffle: { title: string };
};

export type Ticket = {
  id: string;
  ticketNumber: string;
  createdAt: string;
};

export type PaymentInstructions = {
  methods: {
    id: string;
    label: string;
    recipientName: string;
    accountNumber: string | null;
  }[];
};

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

export function setToken(token: string): void {
  localStorage.setItem("token", token);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (
    !headers.has("Content-Type") &&
    options.body &&
    !(typeof FormData !== "undefined" && options.body instanceof FormData)
  ) headers.set("Content-Type", "application/json");
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data as T;
}

async function requestList<T>(path: string): Promise<T[]> {
  const data = await request<unknown>(path);
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    for (const key of ["data", "items", "raffles", "winners"]) {
      if (Array.isArray(record[key])) return record[key] as T[];
    }
  }
  throw new Error(`The API returned an unexpected list response for ${path}`);
}

export const api = {
  registerCustomer: (fullName: string, phone: string, password: string) =>
    request<{ token: string; user: { id: string; phone: string; role: string } }>(
      "/api/auth/register",
      {
        method: "POST",
        body: JSON.stringify({ fullName, phone, password }),
      }
    ),

  customerLogin: (phone: string, password: string) =>
    request<{ token: string; user: { id: string; phone: string; role: string } }>(
      "/api/auth/login",
      {
        method: "POST",
        body: JSON.stringify({ phone, password }),
      }
    ),

  listRaffles: () => requestList<Raffle>("/api/raffles"),
  listWinners: () => requestList<PublicWinner>("/api/raffles/winners"),
  getRaffle: (id: string) => request<Raffle>(`/api/raffles/${encodeURIComponent(id)}`),
  paymentInstructions: () => request<PaymentInstructions>("/api/payments/instructions"),

  createOrder: (raffleId: string, quantity: number) =>
    request<Order>("/api/orders", {
      method: "POST",
      body: JSON.stringify({ raffleId, quantity }),
    }),
  getOrder: (orderId: string) => request<CheckoutOrder>(`/api/orders/${encodeURIComponent(orderId)}`),

  submitPaymentProof: (orderId: string, paymentMethod: string, proof: File, reference: string) => {
    const body = new FormData();
    body.set("orderId", orderId);
    body.set("paymentMethod", paymentMethod);
    body.set("reference", reference);
    body.set("proof", proof);
    return request<{ success: boolean; status: "review" }>("/api/payments/submit-proof", {
      method: "POST",
      body,
    });
  },

  myTickets: () => request<Ticket[]>("/api/tickets/my"),
};
