"use client";

/*
 * Admin: members-only Featured Drops (backend /api/admin/drops, admin + superadmin only).
 *
 * Drops are separate from normal products: they never appear in the shop, search or the normal
 * product list, and they are picked by hand here (never chosen automatically by price). Each drop
 * has a status: Draft (hidden), Live (members see it, inside its optional start/end dates) or
 * Ended (hidden; kept for order history).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Crown,
  ImageOff,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";

import { apiUrl } from "@/lib/api-url";
import { formatINR } from "@/lib/format";

type DropStatus = "draft" | "live" | "ended";

type DropVariant = { id?: string; size: string; color: string; inventory: number };

export type AdminDrop = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price: number | string;
  mrp: number | string;
  fit: string;
  fabric: string;
  inventory: number | string;
  drop_title: string;
  drop_status: DropStatus;
  display_order: number;
  starts_at: string | null;
  ends_at: string | null;
  is_live_now: number | boolean;
  images: { id: string; image_url: string; is_primary: number }[];
  variants: DropVariant[];
};

type SizeRow = { key: string; id?: string; size: string; stock: string };

type FormState = {
  name: string;
  description: string;
  price: string;
  mrp: string;
  color: string;
  fit: string;
  fabric: string;
  dropTitle: string;
  status: DropStatus;
  displayOrder: string;
  startsAt: string;
  endsAt: string;
  sizes: SizeRow[];
};

const newKey = () => Math.random().toString(36).slice(2, 10);
const DEFAULT_SIZES = ["S", "M", "L", "XL"];

const emptyForm = (): FormState => ({
  name: "",
  description: "",
  price: "",
  mrp: "",
  color: "Black",
  fit: "Oversized",
  fabric: "Cotton",
  dropTitle: "",
  status: "draft",
  displayOrder: "",
  startsAt: "",
  endsAt: "",
  sizes: DEFAULT_SIZES.map((size) => ({ key: newKey(), size, stock: "0" })),
});

/** UTC ISO -> value for <input type="datetime-local"> in the admin's own time zone. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : "");

const formatWhen = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : null;

const STATUS_LABEL: Record<DropStatus, string> = { draft: "Draft", live: "Live", ended: "Ended" };

/** What members actually see right now, in words. */
function visibility(drop: AdminDrop): { label: string; tone: "on" | "wait" | "off" } {
  if (drop.drop_status === "live" && Number(drop.is_live_now)) return { label: "Visible to members", tone: "on" };
  if (drop.drop_status === "live" && drop.starts_at && new Date(drop.starts_at) > new Date()) {
    return { label: `Starts ${formatWhen(drop.starts_at)}`, tone: "wait" };
  }
  if (drop.drop_status === "live") return { label: "Past its end date", tone: "off" };
  return { label: "Hidden from members", tone: "off" };
}

const input =
  "w-full min-h-11 rounded-lg border border-[#E3E5EE] bg-white px-3.5 py-2.5 text-[15px] text-[#11162B] outline-none transition placeholder:text-[#5A6075] hover:border-[#4338CA]/50 focus:border-[#4338CA] focus:ring-4 focus:ring-[#4338CA]/15";
const label = "mb-1.5 block text-[13px] font-medium text-[#5A6075]";
const panel = "rounded-xl border border-[#E3E5EE] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)]";
const primary = "bg-[#4338CA] text-white shadow-sm hover:bg-[#2E2699]";

export function FeaturedDropBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#11162B] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-white">
      <Crown className="h-3 w-3" aria-hidden="true" />
      Featured Drop
    </span>
  );
}

export function FeaturedDropsPanel({
  openCreate,
  onCreateHandled,
  onToast,
  onCount,
  reloadKey = 0,
  onEditFull,
}: {
  /** true when the page's "Add Featured Drop" button was pressed (works even before this panel mounted). */
  openCreate: boolean;
  onCreateHandled: () => void;
  onToast: (type: "success" | "error", message: string) => void;
  onCount?: (count: number) => void;
  /** Bump to reload the list (after the full product form saved a drop). */
  reloadKey?: number;
  /** Edit in the full product form instead of the short drop form. */
  onEditFull?: (drop: AdminDrop) => void;
}) {
  const [drops, setDrops] = useState<AdminDrop[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminDrop | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<AdminDrop | null>(null);

  const request = useCallback(async (path: string, options: RequestInit = {}) => {
    const token = typeof window !== "undefined" ? localStorage.getItem("ardenby_admin_token") : null;
    const headers = new Headers(options.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (options.body && !(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
    const res = await fetch(apiUrl(path), { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Something went wrong. Please try again.");
    return data;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const data = await request("/api/admin/drops");
      setDrops(data.drops || []);
      onCount?.((data.drops || []).length);
    } catch (error: any) {
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  }, [request, onCount]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  // The page's "Add Featured Drop" button.
  useEffect(() => {
    if (!openCreate) return;
    setEditing(null);
    setFormOpen(true);
    onCreateHandled();
  }, [openCreate, onCreateHandled]);

  const setStatus = async (drop: AdminDrop, status: DropStatus) => {
    setBusyId(drop.id);
    try {
      await request(`/api/admin/drops/${encodeURIComponent(drop.id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      onToast("success", status === "live" ? `"${drop.name}" is published.` : `"${drop.name}" is now ${STATUS_LABEL[status]}.`);
      await load();
    } catch (error: any) {
      onToast("error", error.message);
    } finally {
      setBusyId(null);
    }
  };

  const move = async (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= drops.length) return;
    const next = [...drops];
    [next[index], next[target]] = [next[target], next[index]];
    setDrops(next);
    setBusyId(next[target].id);
    try {
      const data = await request("/api/admin/drops/order", {
        method: "PUT",
        body: JSON.stringify({ ids: next.map((d) => d.id) }),
      });
      setDrops(data.drops || next);
    } catch (error: any) {
      onToast("error", error.message);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (drop: AdminDrop) => {
    setBusyId(drop.id);
    try {
      await request(`/api/admin/drops/${encodeURIComponent(drop.id)}`, { method: "DELETE" });
      onToast("success", `"${drop.name}" was deleted.`);
      setConfirmDelete(null);
      await load();
    } catch (error: any) {
      onToast("error", error.message);
      setConfirmDelete(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mt-5" aria-labelledby="kv-drops-title">
      <div className={`${panel} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center gap-2">
          <h3 id="kv-drops-title" className="text-lg font-semibold text-[#11162B]">
            Featured Drops
          </h3>
          <FeaturedDropBadge />
        </div>
        <p className="mt-1 max-w-2xl text-[14px] text-[#5A6075]">
          Members-only pieces you pick by hand. They never appear in the shop, search or the normal product
          list. Only active members see Live drops, in the order below.
        </p>
      </div>

      {loading && drops.length === 0 ? (
        <div className={`${panel} mt-3 flex items-center justify-center gap-2 p-10 text-[#5A6075]`}>
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Loading Featured Drops…
        </div>
      ) : loadError ? (
        <div className={`${panel} mt-3 p-6 text-center`}>
          <p className="text-[15px] text-[#11162B]">{loadError}</p>
          <button type="button" onClick={load} className={`mt-3 h-10 rounded-lg px-4 text-[14px] font-semibold ${primary}`}>
            Try again
          </button>
        </div>
      ) : drops.length === 0 ? (
        <div className={`${panel} mt-3 p-10 text-center`}>
          <Crown className="mx-auto h-8 w-8 text-[#4338CA]" aria-hidden="true" />
          <p className="mt-3 text-[15px] font-semibold text-[#11162B]">No Featured Drops yet</p>
          <p className="mt-1 text-[14px] text-[#5A6075]">Add your first members-only piece with “Add Featured Drop”.</p>
        </div>
      ) : (
        <ol className="mt-3 space-y-2.5">
          {drops.map((drop, index) => {
            const image = drop.images.find((i) => Number(i.is_primary)) || drop.images[0];
            const vis = visibility(drop);
            const busy = busyId === drop.id;
            return (
              <li key={drop.id} className={`${panel} flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:p-4`}>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      aria-label={`Move ${drop.name} up`}
                      disabled={index === 0 || Boolean(busyId)}
                      onClick={() => move(index, -1)}
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E3E5EE] text-[#11162B] transition hover:border-[#4338CA] disabled:opacity-35"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${drop.name} down`}
                      disabled={index === drops.length - 1 || Boolean(busyId)}
                      onClick={() => move(index, 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E3E5EE] text-[#11162B] transition hover:border-[#4338CA] disabled:opacity-35"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="h-16 w-14 shrink-0 overflow-hidden rounded-lg border border-[#E3E5EE] bg-[#F5F6FA]">
                    {image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={image.image_url} alt="" className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-[#5A6075]">
                        <ImageOff className="h-4 w-4" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <FeaturedDropBadge />
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[12px] font-medium ${
                          drop.drop_status === "live"
                            ? "border-[#17603F]/30 bg-[#17603F]/10 text-[#17603F]"
                            : drop.drop_status === "ended"
                              ? "border-[#E3E5EE] bg-[#F5F6FA] text-[#5A6075]"
                              : "border-[#4338CA]/25 bg-[#4338CA]/10 text-[#4338CA]"
                        }`}
                      >
                        {STATUS_LABEL[drop.drop_status]}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[15px] font-semibold text-[#11162B]">{drop.name}</p>
                    <p className="truncate text-[13px] text-[#5A6075]">
                      {drop.drop_title} · {formatINR(Number(drop.price))} · {Number(drop.inventory)} in stock
                    </p>
                    <p className={`text-[12.5px] ${vis.tone === "on" ? "text-[#17603F]" : "text-[#5A6075]"}`}>
                      {vis.label}
                      {drop.ends_at ? ` · ends ${formatWhen(drop.ends_at)}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  {drop.drop_status === "live" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setStatus(drop, "draft")}
                      className="h-9 rounded-lg border border-[#E3E5EE] px-3 text-[13px] font-semibold text-[#11162B] transition hover:border-[#4338CA] disabled:opacity-50"
                    >
                      Unpublish
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setStatus(drop, "live")}
                      className={`h-9 rounded-lg px-3 text-[13px] font-semibold transition disabled:opacity-50 ${primary}`}
                    >
                      Publish
                    </button>
                  )}
                  {drop.drop_status !== "ended" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setStatus(drop, "ended")}
                      className="h-9 rounded-lg border border-[#E3E5EE] px-3 text-[13px] font-semibold text-[#11162B] transition hover:border-[#4338CA] disabled:opacity-50"
                    >
                      End
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Edit ${drop.name}`}
                    disabled={busy}
                    onClick={() => {
                      if (onEditFull) return onEditFull(drop);
                      setEditing(drop);
                      setFormOpen(true);
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E3E5EE] text-[#11162B] transition hover:border-[#4338CA] disabled:opacity-50"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${drop.name}`}
                    disabled={busy}
                    onClick={() => setConfirmDelete(drop)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E3E5EE] text-[#B42318] transition hover:border-[#B42318] disabled:opacity-50"
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {formOpen && (
        <DropForm
          drop={editing}
          request={request}
          onClose={() => setFormOpen(false)}
          onSaved={async (message) => {
            setFormOpen(false);
            onToast("success", message);
            await load();
          }}
          onError={(message) => onToast("error", message)}
        />
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-4" role="dialog" aria-modal="true" aria-label="Delete Featured Drop">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl">
            <p className="text-[16px] font-semibold text-[#11162B]">Delete “{confirmDelete.name}”?</p>
            <p className="mt-1.5 text-[14px] text-[#5A6075]">
              This removes the drop, its sizes and images. A drop that has been ordered cannot be deleted; end it instead.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="h-10 rounded-lg border border-[#E3E5EE] px-4 text-[14px] font-semibold text-[#11162B]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === confirmDelete.id}
                onClick={() => remove(confirmDelete)}
                className="h-10 rounded-lg bg-[#B42318] px-4 text-[14px] font-semibold text-white disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function DropForm({
  drop,
  request,
  onClose,
  onSaved,
  onError,
}: {
  drop: AdminDrop | null;
  request: (path: string, options?: RequestInit) => Promise<any>;
  onClose: () => void;
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [form, setForm] = useState<FormState>(() =>
    drop
      ? {
          name: drop.name,
          description: drop.description || "",
          price: String(Number(drop.price)),
          // Empty when there is no real MRP (it then follows the price).
          mrp: Number(drop.mrp) > Number(drop.price) ? String(Number(drop.mrp)) : "",
          color: drop.variants[0]?.color || "Black",
          fit: drop.fit || "Oversized",
          fabric: drop.fabric || "Cotton",
          dropTitle: drop.drop_title,
          status: drop.drop_status,
          displayOrder: String(drop.display_order),
          startsAt: toLocalInput(drop.starts_at),
          endsAt: toLocalInput(drop.ends_at),
          sizes: drop.variants.map((v) => ({ key: newKey(), id: v.id, size: v.size, stock: String(v.inventory) })),
        }
      : emptyForm()
  );
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !saving && onClose();
    window.addEventListener("keydown", onKey);
    dialog.current?.querySelector<HTMLInputElement>("input")?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, saving]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setSize = (key: string, patch: Partial<SizeRow>) =>
    setForm((f) => ({ ...f, sizes: f.sizes.map((s) => (s.key === key ? { ...s, ...patch } : s)) }));

  const totalStock = form.sizes.reduce((t, s) => t + (Number.parseInt(s.stock, 10) || 0), 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!drop && files.length === 0) {
      setError("Add at least one image.");
      return;
    }
    const sizes = form.sizes.filter((s) => s.size.trim());
    if (sizes.length === 0) {
      setError("Add at least one size with its stock.");
      return;
    }

    const body = new FormData();
    body.set("name", form.name);
    body.set("description", form.description);
    body.set("price", form.price);
    body.set("mrp", form.mrp);
    body.set("color", form.color);
    body.set("fit", form.fit);
    body.set("fabric", form.fabric);
    body.set("dropTitle", form.dropTitle);
    body.set("status", form.status);
    body.set("displayOrder", form.displayOrder);
    body.set("startsAt", fromLocalInput(form.startsAt));
    body.set("endsAt", fromLocalInput(form.endsAt));
    body.set(
      "variants",
      JSON.stringify(
        sizes.map((s) => ({
          ...(s.id ? { id: s.id } : {}),
          size: s.size.trim(),
          color: form.color.trim() || "Black",
          inventory: Number.parseInt(s.stock, 10) || 0,
        }))
      )
    );
    files.forEach((f) => body.append("images", f));

    setSaving(true);
    try {
      if (drop) {
        await request(`/api/admin/drops/${encodeURIComponent(drop.id)}`, { method: "PUT", body });
        onSaved(`"${form.name}" was saved.`);
      } else {
        await request("/api/admin/drops", { method: "POST", body });
        onSaved(form.status === "live" ? `"${form.name}" is live for members.` : `"${form.name}" was saved as ${STATUS_LABEL[form.status]}.`);
      }
    } catch (err: any) {
      setError(err.message);
      onError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/45 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={drop ? "Edit Featured Drop" : "Add Featured Drop"}>
      <div ref={dialog} className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#E3E5EE] px-5 py-4">
          <div className="flex items-center gap-2">
            <h3 className="text-[17px] font-semibold text-[#11162B]">{drop ? "Edit Featured Drop" : "Add Featured Drop"}</h3>
            <FeaturedDropBadge />
          </div>
          <button type="button" aria-label="Close" onClick={onClose} disabled={saving} className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5A6075] hover:bg-[#F5F6FA]">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
            <fieldset className="space-y-3">
              <legend className="mb-2 text-[13px] font-semibold uppercase tracking-[0.1em] text-[#11162B]">Drop</legend>
              <div>
                <label className={label} htmlFor="fd-title">Drop title</label>
                <input id="fd-title" required maxLength={150} className={input} value={form.dropTitle} onChange={(e) => set("dropTitle", e.target.value)} placeholder="e.g. Winter Members Drop" />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={label} htmlFor="fd-status">Status</label>
                  <select id="fd-status" className={input} value={form.status} onChange={(e) => set("status", e.target.value as DropStatus)}>
                    <option value="draft">Draft (hidden)</option>
                    <option value="live">Live (members see it)</option>
                    <option value="ended">Ended (hidden)</option>
                  </select>
                </div>
                <div>
                  <label className={label} htmlFor="fd-order">Display order</label>
                  <input id="fd-order" type="number" min={0} max={9999} inputMode="numeric" className={input} value={form.displayOrder} onChange={(e) => set("displayOrder", e.target.value)} placeholder="Last" />
                </div>
                <div>
                  <label className={label} htmlFor="fd-start">Starts (optional)</label>
                  <input id="fd-start" type="datetime-local" className={input} value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} />
                </div>
                <div>
                  <label className={label} htmlFor="fd-end">Ends (optional)</label>
                  <input id="fd-end" type="datetime-local" className={input} value={form.endsAt} onChange={(e) => set("endsAt", e.target.value)} />
                </div>
              </div>
            </fieldset>

            <fieldset className="space-y-3">
              <legend className="mb-2 text-[13px] font-semibold uppercase tracking-[0.1em] text-[#11162B]">Product</legend>
              <div>
                <label className={label} htmlFor="fd-name">Name</label>
                <input id="fd-name" required maxLength={200} className={input} value={form.name} onChange={(e) => set("name", e.target.value)} />
              </div>
              <div>
                <label className={label} htmlFor="fd-desc">Description</label>
                <textarea id="fd-desc" rows={4} maxLength={5000} className={input} value={form.description} onChange={(e) => set("description", e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={label} htmlFor="fd-price">Price (₹)</label>
                  <input id="fd-price" required type="number" min={1} step="0.01" inputMode="decimal" className={input} value={form.price} onChange={(e) => set("price", e.target.value)} />
                </div>
                <div>
                  <label className={label} htmlFor="fd-mrp">MRP (₹, optional)</label>
                  <input id="fd-mrp" type="number" min={1} step="0.01" inputMode="decimal" className={input} value={form.mrp} onChange={(e) => set("mrp", e.target.value)} placeholder="Same as price" />
                </div>
                <div>
                  <label className={label} htmlFor="fd-fit">Fit</label>
                  <input id="fd-fit" maxLength={30} className={input} value={form.fit} onChange={(e) => set("fit", e.target.value)} />
                </div>
                <div>
                  <label className={label} htmlFor="fd-fabric">Fabric</label>
                  <input id="fd-fabric" maxLength={50} className={input} value={form.fabric} onChange={(e) => set("fabric", e.target.value)} />
                </div>
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-2 text-[13px] font-semibold uppercase tracking-[0.1em] text-[#11162B]">Images</legend>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 6))}
                className="block w-full text-[14px] text-[#5A6075] file:mr-3 file:h-10 file:rounded-lg file:border-0 file:bg-[#11162B] file:px-4 file:font-semibold file:text-white"
              />
              <p className="mt-1.5 text-[13px] text-[#5A6075]">
                Up to 6. The first is the card image.{drop ? " Choosing new images replaces the current ones." : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(previews.length ? previews : drop?.images.map((i) => i.image_url) || []).map((src, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={src} src={src} alt={`Image ${i + 1}`} className="h-20 w-16 rounded-md border border-[#E3E5EE] object-cover" />
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-2 text-[13px] font-semibold uppercase tracking-[0.1em] text-[#11162B]">Sizes and stock</legend>
              <div className="mb-3 max-w-xs">
                <label className={label} htmlFor="fd-color">Colour</label>
                <input id="fd-color" maxLength={40} className={input} value={form.color} onChange={(e) => set("color", e.target.value)} />
              </div>
              <div className="space-y-2">
                {form.sizes.map((row) => (
                  <div key={row.key} className="flex items-center gap-2">
                    <input aria-label="Size" maxLength={20} className={`${input} max-w-[120px]`} value={row.size} onChange={(e) => setSize(row.key, { size: e.target.value })} placeholder="Size" />
                    <input aria-label={`Stock for ${row.size || "size"}`} type="number" min={0} inputMode="numeric" className={`${input} max-w-[140px]`} value={row.stock} onChange={(e) => setSize(row.key, { stock: e.target.value })} />
                    <button
                      type="button"
                      aria-label={`Remove size ${row.size}`}
                      onClick={() => setForm((f) => ({ ...f, sizes: f.sizes.filter((s) => s.key !== row.key) }))}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E3E5EE] text-[#5A6075] hover:border-[#B42318] hover:text-[#B42318]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, sizes: [...f.sizes, { key: newKey(), size: "", stock: "0" }] }))}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E3E5EE] px-3 text-[13px] font-semibold text-[#11162B] hover:border-[#4338CA]"
                >
                  <Plus className="h-4 w-4" /> Add size
                </button>
                <span className="text-[13px] text-[#5A6075]">Total stock: {totalStock}</span>
              </div>
            </fieldset>

            {error && (
              <p role="alert" className="rounded-lg border border-[#B42318]/30 bg-[#B42318]/5 px-3 py-2 text-[14px] text-[#B42318]">
                {error}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E3E5EE] px-5 py-3.5">
            <button type="button" onClick={onClose} disabled={saving} className="h-11 rounded-lg border border-[#E3E5EE] px-5 text-[15px] font-semibold text-[#11162B]">
              Cancel
            </button>
            <button type="submit" disabled={saving} className={`inline-flex h-11 items-center gap-2 rounded-lg px-5 text-[15px] font-semibold disabled:opacity-60 ${primary}`}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {drop ? "Save drop" : "Create drop"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
