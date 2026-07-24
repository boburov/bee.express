"use client";

import { useState } from "react";
import { AlertTriangle, Plus, Tag, Trash2 } from "lucide-react";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { Input } from "@/shared/ui/Input";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Select } from "@/shared/ui/Select";
import { Spinner } from "@/shared/ui/Spinner";
import { promosApi } from "@/features/promocodes/api";
import { usePromoCodes } from "@/features/promocodes/hooks";
import type { PromoCode } from "@/features/promocodes/types";
import { useActiveStores } from "@/features/moderation/hooks";
import { formatSum } from "@/shared/lib/format";

const PAGE_SIZE = 20;

/**
 * "Promokodlar" — admin creates per-store discount codes: a code, its store,
 * the percentage off, and an optional max-discount cap. Buyers apply them at
 * checkout for that store's order.
 */
export default function PromocodesPage() {
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = usePromoCodes({ page, pageSize: PAGE_SIZE });
  const stores = useActiveStores({ pageSize: 100 });

  const [code, setCode] = useState("");
  const [storeId, setStoreId] = useState("");
  const [percent, setPercent] = useState("");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function onCreate() {
    setFormError(null);
    if (!storeId) return setFormError("Do'kon tanlang");
    if (code.trim().length < 2) return setFormError("Promokod nomini kiriting");
    const pct = Number(percent);
    if (!Number.isFinite(pct) || pct < 1 || pct > 100) {
      return setFormError("Chegirma foizi 1–100 oralig'ida bo'lsin");
    }
    setCreating(true);
    try {
      await promosApi.create({
        code: code.trim(),
        storeId,
        discountPercent: pct,
        maxDiscount: maxDiscount.trim() ? Number(maxDiscount) : undefined,
      });
      setCode("");
      setPercent("");
      setMaxDiscount("");
      await reload();
    } catch (e) {
      setFormError(extractMsg(e));
    } finally {
      setCreating(false);
    }
  }

  async function onToggle(p: PromoCode) {
    setBusyId(p.id);
    setActionError(null);
    try {
      await promosApi.update(p.id, { isActive: !p.isActive });
      await reload();
    } catch (e) {
      setActionError(extractMsg(e));
    } finally {
      setBusyId(null);
    }
  }

  async function onDelete(p: PromoCode) {
    if (!confirm(`"${p.code}" promokodini o'chirilsinmi?`)) return;
    setBusyId(p.id);
    setActionError(null);
    try {
      await promosApi.remove(p.id);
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
        title="Promokodlar"
        description="Do'kon uchun promokod yarating: nomi, do'koni, necha foiz va maksimal chegirma summasi."
      />

      {/* Create form */}
      <Card>
        <div className="p-4 flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-ink">Yangi promokod</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Input
              label="Promokod"
              name="code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="MASALAN OSH20"
            />
            <Select label="Do'kon" name="storeId" value={storeId} onChange={(e) => setStoreId(e.target.value)}>
              <option value="">— Do&apos;kon tanlang —</option>
              {(stores.data?.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Input
              label="Chegirma (%)"
              name="percent"
              inputMode="numeric"
              value={percent}
              onChange={(e) => setPercent(e.target.value)}
              placeholder="20"
            />
            <Input
              label="Maks. chegirma (so'm)"
              name="maxDiscount"
              inputMode="numeric"
              value={maxDiscount}
              onChange={(e) => setMaxDiscount(e.target.value)}
              placeholder="cheksiz"
            />
          </div>
          {formError ? (
            <p className="text-xs text-danger flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5" /> {formError}
            </p>
          ) : null}
          <div>
            <Button onClick={onCreate} loading={creating} leftIcon={<Plus className="h-4 w-4" />}>
              Promokod yaratish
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

      {loading && !data ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : error ? (
        <p className="text-sm text-danger">{error}</p>
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          icon={<Tag className="h-6 w-6" />}
          title="Hali promokod yo'q"
          description="Yuqoridagi shakl orqali birinchi promokodni yarating."
        />
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {data.data.map((p) => {
              const busy = busyId === p.id;
              return (
                <li key={p.id}>
                  <Card>
                    <div className="p-4 flex items-center gap-4">
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                        <Tag className="h-5 w-5" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-ink tracking-wide truncate">{p.code}</h3>
                          <Badge tone="brand">−{p.discountPercent}%</Badge>
                          {p.isActive ? (
                            <Badge tone="success">Faol</Badge>
                          ) : (
                            <Badge tone="neutral">O&apos;chiq</Badge>
                          )}
                        </div>
                        <p className="text-xs text-ink-muted mt-0.5">
                          {p.store.name}
                          {p.maxDiscount ? ` · maks. ${formatSum(p.maxDiscount)}` : " · cheksiz"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onToggle(p)}
                          loading={busy}
                          disabled={busy}
                        >
                          {p.isActive ? "O'chirish" : "Yoqish"}
                        </Button>
                        <button
                          type="button"
                          onClick={() => onDelete(p)}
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
    </div>
  );
}

function extractMsg(err: unknown): string {
  const e = err as { response?: { data?: { message?: string | string[] } } };
  const msg = e.response?.data?.message;
  if (Array.isArray(msg)) return msg[0] ?? "Xatolik";
  return typeof msg === "string" ? msg : "Xatolik yuz berdi";
}
