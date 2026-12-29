export type SiteCheck = { area: string; name: string; status: 'pass' | 'fail' | 'skipped'; detail: string };

export type ProductItem = {
  slug: string;
  name: string;
  image: string | null;
  price: number;
  mrp: number;
  sizes: { size: string; color: string; stock: number }[];
};
export type OrderItem = {
  orderNumber: string;
  status: string;
  payment: string;
  paymentStatus: string;
  total: number;
  customer: string;
  placedAt: string | null;
  items: number;
};
export type SalesData = {
  from: string;
  to: string;
  revenue: number;
  orders: number;
  average: number;
  cancelled: number;
  topProducts: { name: string; image: string | null; units: number; revenue: number }[];
  alerts: string[];
};
export type ResultCard =
  | { type: 'products'; total: number; numbered?: boolean; products: ProductItem[] }
  | { type: 'orders'; total: number; orders: OrderItem[] }
  | ({ type: 'sales' } & SalesData);

export type Entry = {
  id: string;
  type: 'you' | 'agent' | 'step' | 'decision' | 'error';
  text: string;
  status?: 'running' | 'done' | 'failed';
  error?: string;
  approved?: boolean;
  checks?: SiteCheck[];
  report?: { passed: number; failed: number; skipped: number };
  card?: ResultCard;
};
export type Action = {
  title: string;
  rows: { label: string; from?: string; to?: string }[];
  note: string | null;
  danger: boolean;
  image?: string | null;
};
export type AgentState = {
  configured: boolean;
  brain?: 'ai' | 'basic';
  status: 'idle' | 'working' | 'waiting';
  auto: boolean;
  log: Entry[];
  pending: { id: string; actions: Action[] } | null;
};

export type OrbState = 'asleep' | 'waking' | 'listening' | 'thinking' | 'speaking' | 'success' | 'error';
