"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Package,
  Pencil,
  Plus,
  Search,
  Store as StoreIcon,
  Trash2,
} from "lucide-react";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { Input } from "@/shared/ui/Input";
import { Modal } from "@/shared/ui/Modal";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Select } from "@/shared/ui/Select";
import { Spinner } from "@/shared/ui/Spinner";
import { bundlesApi } from "@/features/bundles/api";
import { useBundles } from "@/features/bundles/hooks";
import type { BundleDetail, BundleListItem, StoreOffer } from "@/features/bundles/types";
import { useActiveStores } from "@/features/moderation/hooks";
import { formatSum } from "@/shared/lib/format";

const PAGE_SIZE = 20;

/**
 * "To'plamlar" — admin builds a bundle for a store and attaches that store's
 * products. On the customer side, adding a bundle drops every item into the
 * cart at once.
 */
export default function BundlesPage() {
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useBundles({ page, pageSize: PAGE_SIZE });

  // Active stores for the "which store" picker.
  const stores = useActiveStores({ pageSize: 100 });

  const [storeId, setStoreId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [editing, setEditing] = useState<BundleListItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function onCreate() {
    setFormError(null);
    if (!storeId) return setFormError("Do'kon tanlang");
    if (name.trim().length < 2) return setFormError("To'plam nomini kiriting");
    setCreating(true);
    try {
      const b = await bundlesApi.create({
        storeId,
        name: name.trim(),
        description: description.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
      });
      setName("");
      setDescription("");
      setImageUrl("");
      await reload();
      // Jump straight into the item editor for the new bundle.
      setEditing({
        id: b.id,
        name: b.name,
        description: b.description,
        imageUrl: b.imageUrl,
        isActive: b.isActive,
        sortOrder: b.sortOrder,
        store: { id: b.store.id, name: b.store.name },
        itemCount: b.items.length,
        createdAt: new Date(0).toISOString(),
      });
    } catch (e) {
      setFormError(extractMsg(e));
    } finally {
      setCreating(false);
    }
  }

  async function onToggle(b: BundleListItem) {
    setBusyId(b.id);
    setActionError(null);
    try {
      await bundlesApi.update(b.id, { isActive: !b.isActive });
      await reload();
    } catch (e) {
      setActionError(extractMsg(e));
    } finally {
      setBusyId(null);
    }
  }

  async function onDelete(b: BundleListItem) {
    if (!confirm(`"${b.name}" to'plami o'chirilsinmi?`)) return;
    setBusyId(b.id);
    setActionError(null);
    try {
      await bundlesApi.remove(b.id);
      await reload();
    } catch (e) {
      setActionError(extractMsg(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="To'plamlar"
        description="Do'kon uchun to'plam (kombo) yarating va mahsulotlarini biriktiring. Mijoz to'plamni qo'shsa, hamma mahsulot birdan savatga tushadi."
      />

      {/* Create form */}
      <Card>
        <div className="p-4 flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-ink">Yangi to&apos;plam</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Do'kon"
              name="storeId"
              value={storeId}
              onChange={(e) => setStoreId(e.target.value)}
            >
              <option value="">— Do&apos;kon tanlang —</option>
              {(stores.data?.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Input
              label="Nomi"
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Masalan: Oilaviy set"
            />
            <Input
              label="Tavsif (ixtiyoriy)"
              name="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="2 lavash + 2 kola…"
            />
            <Input
              label="Rasm URL (ixtiyoriy)"
              name="imageUrl"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://…"
            />
          </div>
          {formError ? (
            <p className="text-xs text-danger flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5" /> {formError}
            </p>
          ) : null}
          <div>
            <Button
              onClick={onCreate}
              loading={creating}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              To&apos;plam yaratish
            </Button>
          </div>
        </div>
      </Card>

      {actionError ? (
        <Card>
          <div className="p-3 flex items-start gap-2 text-sm text-danger">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{actionError}</span>
          </div>
        </Card>
      ) : null}

      {/* Bundle list */}
      {loading && !data ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : error ? (
        <p className="text-sm text-danger">{error}</p>
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="Hali to'plam yo'q"
          description="Yuqoridagi shakl orqali birinchi to'plamni yarating."
        />
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {data.data.map((b) => {
              const busy = busyId === b.id;
              return (
                <li key={b.id}>
                  <Card>
                    <div className="p-4 flex items-center gap-4">
                      <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-3 text-ink-muted">
                        {b.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={b.imageUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Package className="h-6 w-6" />
                        )}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-ink truncate">{b.name}</h3>
                          {b.isActive ? (
                            <Badge tone="success">Faol</Badge>
                          ) : (
                            <Badge tone="neutral">O&apos;chiq</Badge>
                          )}
                        </div>
                        <p className="text-xs text-ink-muted mt-0.5 inline-flex items-center gap-1">
                          <StoreIcon className="h-3 w-3" /> {b.store.name}
                          {" · "}
                          {b.itemCount} ta mahsulot
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditing(b)}
                          leftIcon={<Pencil className="h-4 w-4" />}
                        >
                          Mahsulotlar
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onToggle(b)}
                          loading={busy}
                          disabled={busy}
                        >
                          {b.isActive ? "O'chirish" : "Yoqish"}
                        </Button>
                        <button
                          type="button"
                          onClick={() => onDelete(b)}
                          disabled={busy}
                          aria-label="Butunlay o'chirish"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-muted hover:bg-red-50 hover:text-danger disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>

          {data.meta.totalPages > 1 ? (
            <div className="flex items-center justify-between gap-3 mt-2">
              <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
                Oldingi
              </Button>
              <span className="text-xs text-ink-muted tabular-nums">
                {page} / {data.meta.totalPages} · {data.meta.total} ta
              </span>
              <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page >= data.meta.totalPages}>
                Keyingi
              </Button>
            </div>
          ) : null}
        </>
      )}

      {editing ? (
        <BundleEditor
          bundleId={editing.id}
          storeId={editing.store.id}
          storeName={editing.store.name}
          onClose={() => {
            setEditing(null);
            void reload();
          }}
        />
      ) : null}
    </div>
  );
}

// ─── Item editor modal ──────────────────────────────────────────────

function BundleEditor({
  bundleId,
  storeId,
  storeName,
  onClose,
}: {
  bundleId: string;
  storeId: string;
  storeName: string;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<BundleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busyOffer, setBusyOffer] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [offers, setOffers] = useState<StoreOffer[]>([]);
  const [offersLoading, setOffersLoading] = useState(false);

  async function loadDetail() {
    try {
      setDetail(await bundlesApi.get(bundleId));
    } catch (e) {
      setErr(extractMsg(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bundleId]);

  // Load store offers (debounced by the search box).
  useEffect(() => {
    let cancelled = false;
    setOffersLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await bundlesApi.storeOffers(storeId, q || undefined);
        if (!cancelled) setOffers(res);
      } catch {
        if (!cancelled) setOffers([]);
      } finally {
        if (!cancelled) setOffersLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [storeId, q]);

  const addedOfferIds = new Set((detail?.items ?? []).map((it) => it.offerId));

  async function onAdd(offerId: string) {
    setBusyOffer(offerId);
    setErr(null);
    try {
      setDetail(await bundlesApi.addItem(bundleId, { offerId, qty: 1 }));
    } catch (e) {
      setErr(extractMsg(e));
    } finally {
      setBusyOffer(null);
    }
  }

  async function onRemove(itemId: string) {
    setBusyOffer(itemId);
    setErr(null);
    try {
      setDetail(await bundlesApi.removeItem(bundleId, itemId));
    } catch (e) {
      setErr(extractMsg(e));
    } finally {
      setBusyOffer(null);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={detail ? detail.name : "To'plam mahsulotlari"}
      description={`${storeName} — mahsulot qo'shing yoki olib tashlang`}
      footer={<Button onClick={onClose}>Tayyor</Button>}
    >
      {loading ? (
        <div className="flex justify-center py-8"><Spinner /></div>
      ) : (
        <div className="flex flex-col gap-5">
          {err ? (
            <p className="text-xs text-danger flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5" /> {err}
            </p>
          ) : null}

          {/* Current items */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-ink">To&apos;plamdagi mahsulotlar</h4>
              {detail ? (
                <span className="text-xs font-semibold text-ink tabular-nums">
                  Jami: {formatSum(detail.totalPrice)}
                </span>
              ) : null}
            </div>
            {!detail || detail.items.length === 0 ? (
              <p className="text-xs text-ink-muted py-2">Hali mahsulot biriktirilmagan.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line-soft rounded-lg border border-line">
                {detail.items.map((it) => (
                  <li key={it.id} className="flex items-center gap-3 p-2.5">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-3 text-ink-muted">
                      {it.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={it.imageUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Package className="h-4 w-4" />
                      )}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-ink truncate">{it.title}</p>
                      <p className="text-[11px] text-ink-muted tabular-nums">
                        {it.qty}× {formatSum(it.price)}
                        {it.stock < it.qty ? " · qoldiq kam" : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemove(it.id)}
                      disabled={busyOffer === it.id}
                      aria-label="Olib tashlash"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-red-50 hover:text-danger disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Offer picker */}
          <div className="flex flex-col gap-2">
            <h4 className="text-sm font-semibold text-ink">Do&apos;kon mahsulotlari</h4>
            <Input
              name="offer-q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Mahsulot nomi bo'yicha qidirish…"
              leftSlot={<Search className="h-4 w-4" />}
            />
            {offersLoading ? (
              <div className="flex justify-center py-4"><Spinner size="sm" /></div>
            ) : offers.length === 0 ? (
              <p className="text-xs text-ink-muted py-2">Mahsulot topilmadi.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line-soft rounded-lg border border-line max-h-64 overflow-y-auto">
                {offers.map((o) => {
                  const added = addedOfferIds.has(o.offerId);
                  return (
                    <li key={o.offerId} className="flex items-center gap-3 p-2.5">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-3 text-ink-muted">
                        {o.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={o.imageUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Package className="h-4 w-4" />
                        )}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-ink truncate">{o.title}</p>
                        <p className="text-[11px] text-ink-muted tabular-nums">
                          {formatSum(o.price)} · qoldiq {o.stock}
                        </p>
                      </div>
                      {added ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                          <Check className="h-4 w-4" /> Qo&apos;shilgan
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onAdd(o.offerId)}
                          loading={busyOffer === o.offerId}
                          disabled={busyOffer === o.offerId}
                          leftIcon={<Plus className="h-4 w-4" />}
                        >
                          Qo&apos;shish
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

function extractMsg(err: unknown): string {
  const e = err as { response?: { data?: { message?: string | string[] } } };
  const msg = e.response?.data?.message;
  if (Array.isArray(msg)) return msg[0] ?? "Xatolik";
  return typeof msg === "string" ? msg : "Xatolik yuz berdi";
}
