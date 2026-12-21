export type Raffle = {
  id: string;
  title: string;
  description?: string | null;
  itemType: "car" | "house" | "birr";
  itemDetails: Record<string, unknown>;
  ticketPrice: string;
  totalTickets: number;
  status: string;
  salesEndAt: string;
  drawAt?: string | null;
  createdAt: string;
};

export type Draw = {
  id: string;
  raffleId: string;
  ticketListHash: string;
  randomSeed?: string | null;
  randomSource?: string | null;
  winnerTicket?: string | null;
  proof?: Record<string, unknown> | null;
  executedAt?: string | null;
};

export type AdminOrder = {
  id: string;
  raffleId: string;
  quantity: number;
  amount: string;
  status: "pending" | "review" | "paid" | "failed" | "expired";
  paymentRef?: string | null;
  paymentMethod?: string | null;
  submittedReference?: string | null;
  proofAvailable: boolean;
  createdAt: string;
  paidAt?: string | null;
  user: { phone: string; fullName?: string | null };
  raffle: {
    title: string;
    itemType: "car" | "house" | "birr";
    status: string;
    salesEndAt: string;
  };
  tickets: { ticketNumber: string }[];
};

export type OrderStats = {
  total: number;
  paid: number;
  pending: number;
  review: number;
  failed: number;
  totalRevenue: string | number;
};

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("admin_token");
}

export function setToken(token: string): void {
  localStorage.setItem("admin_token", token);
}

export function clearToken(): void {
  localStorage.removeItem("admin_token");
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const isAdminLogin = path === "/api/auth/admin/login";
    if (response.status === 401 && !isAdminLogin && typeof window !== "undefined") {
      clearToken();
      if (window.location.pathname !== "/admin/login") window.location.assign("/admin/login");
    }
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data as T;
}

export const adminApi = {
  adminSetupStatus: () => request<{ available: boolean }>("/api/auth/admin/setup-status"),
  createFirstAdmin: (phone: string, password: string, confirmPassword: string) =>
    request<{ token: string }>("/api/auth/admin/setup", {
      method: "POST",
      body: JSON.stringify({ phone, password, confirmPassword }),
    }),
  login: (phone: string, password: string) =>
    request<{ token: string }>("/api/auth/admin/login", {
      method: "POST",
      body: JSON.stringify({ phone, password }),
    }),

  listRaffles: () => request<Raffle[]>("/api/raffles/admin/all"),
  getRaffle: (id: string) => request<Raffle>(`/api/raffles/admin/${encodeURIComponent(id)}`),
  createRaffle: (payload: {
    title: string;
    description?: string;
    itemType: "car" | "house" | "birr";
    itemDetails: Record<string, unknown>;
    ticketPrice: number;
    totalTickets: number;
    salesEndAt: string;
    drawAt?: string;
  }) =>
    request<Raffle>("/api/raffles", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  uploadRafflePhoto: (id: string, photo: File) => {
    const formData = new FormData();
    formData.append("photo", photo);
    return request<Raffle>(`/api/raffles/${encodeURIComponent(id)}/photo`, {
      method: "POST",
      body: formData,
    });
  },
  updateRaffle: (id: string, payload: {
    title?: string;
    description?: string;
    itemDetails?: Record<string, unknown>;
    salesEndAt?: string;
    drawAt?: string | null;
  }) =>
    request<Raffle>(`/api/raffles/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  activateRaffle: (id: string) =>
    request<Raffle>(`/api/raffles/${encodeURIComponent(id)}/activate`, { method: "PATCH" }),
  cancelRaffle: (id: string) =>
    request<Raffle>(`/api/raffles/${encodeURIComponent(id)}/cancel`, { method: "PATCH" }),
  prepareDraw: (raffleId: string) =>
    request<Draw>(`/api/draws/${encodeURIComponent(raffleId)}/prepare`, { method: "POST" }),
  executeDraw: (raffleId: string) =>
    request<{ winner: { ticketNumber: string }; winnerIndex: number; proof: { source: string } }>(
      `/api/draws/${encodeURIComponent(raffleId)}/execute`,
      { method: "POST" }
    ),
  getDrawProof: (raffleId: string) =>
    request<Draw>(`/api/draws/${encodeURIComponent(raffleId)}/proof`),
  listOrders: (params?: { raffleId?: string; status?: string }) => {
    const query = new URLSearchParams();
    if (params?.raffleId) query.set("raffleId", params.raffleId);
    if (params?.status) query.set("status", params.status);
    const suffix = query.size ? `?${query.toString()}` : "";
    return request<AdminOrder[]>(`/api/orders/admin/all${suffix}`);
  },
  orderStats: () => request<OrderStats>("/api/orders/admin/stats"),
  markOrderFailed: (id: string) =>
    request<AdminOrder>(`/api/orders/${encodeURIComponent(id)}/fail`, { method: "PATCH" }),
  approvePayment: (id: string) =>
    request<{ success: boolean; tickets: { ticketNumber: string }[] }>(
      `/api/orders/${encodeURIComponent(id)}/approve`,
      { method: "PATCH" }
    ),
  getPaymentProof: async (id: string) => {
    const token = getToken();
    const response = await fetch(`/api/orders/${encodeURIComponent(id)}/proof`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || `Request failed (${response.status})`);
    }
    return response.blob();
  },
};
