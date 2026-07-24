"use client";

import { useState } from "react";
import { AlertTriangle, Check, CreditCard, ExternalLink, X } from "lucide-react";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Spinner } from "@/shared/ui/Spinner";
import { paymentsApi } from "@/features/payments/api";
import { usePayments } from "@/features/payments/hooks";
import type { PaymentOrder, PaymentStatus } from "@/features/payments/types";
import { formatDateTime, formatSum } from "@/shared/lib/format";

const PAGE_SIZE = 20;

const STATUS_META: Record<
  PaymentStatus,
  { label: string; tone: "neutral" | "warning" | "success" | "danger" }
> = {
  UNPAID: { label: "To'lanmagan", tone: "neutral" },
  AWAITING_REVIEW: { label: "Tekshiruvda", tone: "warning" },
  VERIFIED: { label: "Tasdiqlangan", tone: "success" },
  REJECTED: { label: "Rad etilgan", tone: "danger" },
};

const FILTERS: { label: string; value: PaymentStatus | undefined }[] = [
  { label: "Barchasi", value: undefined },
  { label: "Tekshiruvda", value: "AWAITING_REVIEW" },
  { label: "Tasdiqlangan", value: "VERIFIED" },
  { label: "Rad etilgan", value: "REJECTED" },
];

/**
 * "To'lovlar" — admin verifies card-transfer receipts. Each row is a CARD order
 * with the buyer's uploaded receipt; the admin confirms the money really landed.
 */
export default function PaymentsPage() {
  const [status, setStatus] = useState<PaymentStatus | undefined>("AWAITING_REVIEW");
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = usePayments({ status, page, pageSize: PAGE_SIZE });

  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function onVerify(o: PaymentOrder) {
    setBusyId(o.id);
    setActionError(null);
    try {
      await paymentsApi.review(o.id, { status: "VERIFIED" });
      await reload();
    } catch (e) {
      setActionError(extractMsg(e));
    } finally {
      setBusyId(null);
    }
  }

  async function onReject(o: PaymentOrder) {
    const note = prompt(`"${o.orderNumber}" to'lovini rad etish sababi (ixtiyoriy):`) ?? undefined;
    setBusyId(o.id);
    setActionError(null);
    try {
      await paymentsApi.review(o.id, { status: "REJECTED", note: note || undefined });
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
        title="To'lovlar"
        description="Karta orqali to'lovlar cheki. Chekni ko'rib, to'lov haqiqatan tushganini tasdiqlang."
      />

      <div className="flex gap-1 rounded-lg border border-line bg-surface p-1 w-fit">
        {FILTERS.map((f) => {
          const active = status === f.value;
          return (
            <button
              key={f.label}
              type="button"
              onClick={() => { setStatus(f.value); setPage(1); }}
              className={`h-8 px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                active ? "bg-brand-500 text-white" : "text-ink-muted hover:text-ink"
              }`}
            >
              {f.label}
              {f.value === "AWAITING_REVIEW" && data && data.meta.awaiting > 0 ? (
                <span className={`ml-1.5 ${active ? "text-white" : "text-brand-700"}`}>
                  {data.meta.awaiting}
                </span>
              ) : null}
            </button>
          );
        })}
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
          icon={<CreditCard className="h-6 w-6" />}
          title="To'lov topilmadi"
          description="Karta orqali to'langan buyurtmalar cheki shu yerda ko'rinadi."
        />
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {data.data.map((o) => {
              const busy = busyId === o.id;
              const meta = STATUS_META[o.paymentStatus];
              return (
                <li key={o.id}>
                  <Card>
                    <div className="p-4 flex gap-4">
                      {/* Receipt */}
                      {o.paymentReceiptUrl ? (
                        <a
                          href={o.paymentReceiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-line group"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={o.paymentReceiptUrl} alt="Chek" className="h-full w-full object-cover" />
                          <span className="absolute inset-0 flex items-center justify-center bg-ink/0 group-hover:bg-ink/40 text-white opacity-0 group-hover:opacity-100 transition">
                            <ExternalLink className="h-5 w-5" />
                          </span>
                        </a>
                      ) : (
                        <span className="inline-flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-ink-faint">
                          <CreditCard className="h-6 w-6" />
                        </span>
                      )}

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-ink truncate">{o.orderNumber}</h3>
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                        </div>
                        <p className="text-xs text-ink-muted mt-0.5">
                          {o.store.name} · {formatDateTime(o.createdAt)}
                        </p>
                        <p className="text-sm font-semibold text-ink mt-1 tabular-nums">{formatSum(o.total)}</p>
                        {o.customerName || o.customerPhone ? (
                          <p className="text-[11px] text-ink-faint mt-0.5">
                            {o.customerName ?? ""} {o.customerPhone ? `· ${o.customerPhone}` : ""}
                          </p>
                        ) : null}
                        {o.paymentReviewNote ? (
                          <p className="text-[11px] text-danger mt-1">Izoh: {o.paymentReviewNote}</p>
                        ) : null}
                      </div>

                      {o.paymentStatus === "AWAITING_REVIEW" ? (
                        <div className="flex flex-col gap-2 shrink-0">
                          <Button
                            size="sm"
                            onClick={() => onVerify(o)}
                            loading={busy}
                            disabled={busy}
                            leftIcon={<Check className="h-4 w-4" />}
                          >
                            Tasdiqlash
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onReject(o)}
                            disabled={busy}
                            leftIcon={<X className="h-4 w-4" />}
                            className="text-danger border-red-200 hover:bg-red-50"
                          >
                            Rad etish
                          </Button>
                        </div>
                      ) : null}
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
