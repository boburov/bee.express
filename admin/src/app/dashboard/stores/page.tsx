"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Plus, Search, Store as StoreIcon } from "lucide-react";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { Input } from "@/shared/ui/Input";
import { Modal } from "@/shared/ui/Modal";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Select } from "@/shared/ui/Select";
import { Spinner } from "@/shared/ui/Spinner";
import { moderationApi } from "@/features/moderation/api";
import { useActiveStores } from "@/features/moderation/hooks";
import type { ActiveStore } from "@/features/moderation/types";
import { categoryApi, type Category } from "@/entities/catalog/api";
import { usersApi } from "@/entities/user/api";
import type { AdminUser } from "@/entities/user/types";

const PAGE_SIZE = 20;

/**
 * "Do'konlar" — admin curates ACTIVE stores: assign each a primary category
 * (e.g. Konstovar) and create a brand-new store on behalf of a seller.
 */
export default function StoresPage() {
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useActiveStores({ page, pageSize: PAGE_SIZE, q: q || undefined });

  const [categories, setCategories] = useState<Category[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    categoryApi.list().then(setCategories).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(qInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [qInput]);

  async function onCategory(store: ActiveStore, categoryId: string) {
    setBusyId(store.id);
    setActionError(null);
    try {
      await moderationApi.setStoreCategory(store.id, categoryId || null);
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
        title="Do'konlar"
        description="ACTIVE do'konlarga kategoriya biriktiring yoki yangi do'kon oching."
        actions={
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>
            Yangi do'kon
          </Button>
        }
      />

      <div className="max-w-md">
        <Input
          name="q"
          value={qInput}
          onChange={(e) => setQInput(e.target.value)}
          placeholder="Do'kon nomi bo'yicha qidirish…"
          leftSlot={<Search className="h-4 w-4" />}
        />
      </div>

      {actionError ? (
        <Card>
          <div className="p-3 flex items-start gap-2 text-sm text-danger">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{actionError}</span>
          </div>
        </Card>
      ) : null}

      {loading && !data ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : error ? (
        <p className="text-sm text-danger">{error}</p>
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          icon={<StoreIcon className="h-6 w-6" />}
          title="ACTIVE do'kon topilmadi"
          description="Yangi do'kon oching yoki sotuvchilar do'kon yaratib, moderatsiyadan o'tkazsin."
        />
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {data.data.map((s) => {
              const busy = busyId === s.id;
              return (
                <li key={s.id}>
                  <Card>
                    <div className="p-4 flex items-center gap-4">
                      <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-3 text-ink-muted">
                        {s.logoUrl || s.bannerUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={(s.logoUrl ?? s.bannerUrl)!} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <StoreIcon className="h-6 w-6" />
                        )}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-ink truncate">{s.name}</h3>
                          {s.category ? (
                            <Badge tone="brand">{s.category.name}</Badge>
                          ) : (
                            <Badge tone="neutral">Kategoriyasiz</Badge>
                          )}
                          {!s.isOpen ? <Badge tone="warning">Yopiq</Badge> : null}
                        </div>
                        {s.address ? (
                          <p className="text-xs text-ink-muted truncate mt-0.5">{s.address}</p>
                        ) : null}
                      </div>
                      <div className="w-48 shrink-0">
                        <Select
                          name={`cat-${s.id}`}
                          value={s.categoryId ?? ""}
                          disabled={busy}
                          onChange={(e) => onCategory(s, e.target.value)}
                        >
                          <option value="">— Kategoriyasiz —</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </Select>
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

      {creating ? (
        <CreateStoreModal
          categories={categories}
          onClose={() => setCreating(false)}
          onCreated={async () => {
            setCreating(false);
            await reload();
          }}
        />
      ) : null}
    </div>
  );
}

// ─── Create store modal ─────────────────────────────────────────────

function CreateStoreModal({
  categories,
  onClose,
  onCreated,
}: {
  categories: Category[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [sellers, setSellers] = useState<AdminUser[]>([]);
  const [f, setF] = useState({
    ownerId: "",
    name: "",
    categoryId: "",
    phone: "",
    address: "",
    latitude: "",
    longitude: "",
    deliveryRadiusKm: "",
    deliveryBaseFee: "",
    deliveryPerKmFee: "",
    deliveryEtaMinutes: "",
    minOrderAmount: "",
    isOpen: true,
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    usersApi
      .list({ roleSlug: "seller", pageSize: 100 })
      .then((r) => setSellers(r.items))
      .catch(() => setSellers([]));
  }, []);

  function set<K extends keyof typeof f>(key: K, value: (typeof f)[K]) {
    setF((prev) => ({ ...prev, [key]: value }));
  }
  const num = (v: string) => (v.trim() === "" ? undefined : Number(v));

  async function onSubmit() {
    setErr(null);
    if (!f.ownerId) return setErr("Egasini (sotuvchi) tanlang");
    if (f.name.trim().length < 2) return setErr("Do'kon nomini kiriting");
    if ((f.latitude === "") !== (f.longitude === "")) {
      return setErr("Koordinatalar — ikkalasi ham to'ldirilishi yoki bo'sh bo'lishi kerak");
    }
    setSaving(true);
    try {
      await moderationApi.createStore({
        ownerId: f.ownerId,
        name: f.name.trim(),
        categoryId: f.categoryId || undefined,
        phone: f.phone.trim() || undefined,
        address: f.address.trim() || undefined,
        latitude: num(f.latitude),
        longitude: num(f.longitude),
        deliveryRadiusKm: num(f.deliveryRadiusKm),
        deliveryBaseFee: num(f.deliveryBaseFee),
        deliveryPerKmFee: num(f.deliveryPerKmFee),
        deliveryEtaMinutes: num(f.deliveryEtaMinutes),
        minOrderAmount: num(f.minOrderAmount),
        isOpen: f.isOpen,
      });
      onCreated();
    } catch (e) {
      setErr(extractMsg(e));
    } finally {
      setSaving(false);
    }
  }

  const sellerLabel = (u: AdminUser) =>
    `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() || u.phone || u.id;

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Yangi do'kon"
      description="Admin do'konni to'g'ridan-to'g'ri ACTIVE holatda ochadi."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Bekor
          </Button>
          <Button onClick={onSubmit} loading={saving}>
            Do'kon ochish
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {err ? (
          <p className="text-xs text-danger flex items-center gap-1">
            <AlertTriangle className="h-3.5 w-3.5" /> {err}
          </p>
        ) : null}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select label="Egasi (sotuvchi)" name="ownerId" value={f.ownerId} onChange={(e) => set("ownerId", e.target.value)}>
            <option value="">— Sotuvchi tanlang —</option>
            {sellers.map((u) => (
              <option key={u.id} value={u.id}>
                {sellerLabel(u)}
              </option>
            ))}
          </Select>
          <Select label="Kategoriya" name="categoryId" value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
            <option value="">— Kategoriyasiz —</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Input label="Nomi" name="name" value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Do'kon nomi" />
          <Input label="Telefon" name="phone" value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+998…" />
          <Input label="Manzil" name="address" value={f.address} onChange={(e) => set("address", e.target.value)} className="sm:col-span-2" placeholder="Ko'cha, uy…" />
          <Input label="Latitude" name="latitude" inputMode="decimal" value={f.latitude} onChange={(e) => set("latitude", e.target.value)} placeholder="41.31" />
          <Input label="Longitude" name="longitude" inputMode="decimal" value={f.longitude} onChange={(e) => set("longitude", e.target.value)} placeholder="69.28" />
          <Input label="Radius (km)" name="deliveryRadiusKm" inputMode="numeric" value={f.deliveryRadiusKm} onChange={(e) => set("deliveryRadiusKm", e.target.value)} placeholder="5" />
          <Input label="Yetkazish (asosiy, so'm)" name="deliveryBaseFee" inputMode="numeric" value={f.deliveryBaseFee} onChange={(e) => set("deliveryBaseFee", e.target.value)} placeholder="10000" />
          <Input label="1 km narxi (so'm)" name="deliveryPerKmFee" inputMode="numeric" value={f.deliveryPerKmFee} onChange={(e) => set("deliveryPerKmFee", e.target.value)} placeholder="2000" />
          <Input label="Yetkazish vaqti (daq)" name="deliveryEtaMinutes" inputMode="numeric" value={f.deliveryEtaMinutes} onChange={(e) => set("deliveryEtaMinutes", e.target.value)} placeholder="30" />
          <Input label="Min. buyurtma (so'm)" name="minOrderAmount" inputMode="numeric" value={f.minOrderAmount} onChange={(e) => set("minOrderAmount", e.target.value)} placeholder="0" />
        </div>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={f.isOpen}
            onChange={(e) => set("isOpen", e.target.checked)}
            className="h-4 w-4 rounded border-line text-brand-600 focus:ring-brand-200"
          />
          Hozir ochiq (buyurtma qabul qiladi)
        </label>
      </div>
    </Modal>
  );
}

function extractMsg(err: unknown): string {
  const e = err as { response?: { data?: { message?: string | string[] } } };
  const msg = e.response?.data?.message;
  if (Array.isArray(msg)) return msg[0] ?? "Xatolik";
  return typeof msg === "string" ? msg : "Xatolik yuz berdi";
}
