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
/** Coupons, banners, drops, reviews, returns, categories and settings all look like this. */
export type ListRow = {
  title: string;
  status: string;
  tone: 'success' | 'warning' | 'error' | 'neutral' | 'accent';
  image: string | null;
  wide: boolean;
  lines: string[];
};
export type AnalysisArea = 'security' | 'speed' | 'shop' | 'seo';
export type AnalysisData = {
  at: string;
  saved: boolean;
  /** null: nothing in that area could be checked. */
  scores: Record<AnalysisArea | 'overall', number | null>;
  checks: { ran: number; total: number; passed: number };
  areas: Record<AnalysisArea, { ran: number; total: number }>;
  /** `fixes`: how many of its items the agent can still fix. */
  problems: { id: string; area: AnalysisArea; severity: 'Critical' | 'High' | 'Medium' | 'Low'; title: string; detail: string; why: string; how: string; fixes: number; fixed: boolean }[];
  pending: { title: string; count: number | null; detail: string; open: string }[];
  pendingTotal: number;
  notChecked: { area: AnalysisArea; title: string; detail: string }[];
};
export type ResultCard =
  | ({ type: 'analysis' } & AnalysisData)
  | { type: 'products'; total: number; numbered?: boolean; products: ProductItem[] }
  | { type: 'orders'; total: number; orders: OrderItem[] }
  | { type: 'list'; title: string; total: number; numbered: boolean; rows: ListRow[] }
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
  /** The admin page to go to once this answer was spoken. */
  open?: string;
};
export type Action = {
  title: string;
  rows: { label: string; from?: string; to?: string }[];
  note: string | null;
  danger: boolean;
  image?: string | null;
  /** What has to be said instead of a plain yes, for a delete or a cancelled order. */
  confirm?: string | null;
};
/** The product being made by voice, as far as it is filled in. */
export type Draft = {
  step: 'name' | 'category' | 'price' | 'mrp' | 'sizes' | 'colours' | 'stock' | 'fabric' | 'description' | 'photos' | 'summary';
  noPhoto: boolean;
  photos: { id: string }[];
  name: string | null;
  category: string | null;
  price: number | null;
  mrp: number | null;
  fabric: string | null;
  description: string | null;
  sizes: string[];
  colours: string[];
  stock: { size: string; color: string; stock: number | null }[];
};
export type AgentState = {
  configured: boolean;
  brain?: 'ai' | 'basic';
  status: 'idle' | 'working' | 'waiting';
  auto: boolean;
  log: Entry[];
  draft?: Draft | null;
  pending: { id: string; actions: Action[] } | null;
};

export type OrbState = 'asleep' | 'waking' | 'listening' | 'thinking' | 'speaking' | 'success' | 'error';
