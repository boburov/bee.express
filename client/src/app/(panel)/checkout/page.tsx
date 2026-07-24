"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Check,
  Copy,
  CreditCard,
  MapPin,
  Plus,
  ShoppingBag,
  Store,
  Tag,
  Upload,
  X,
} from "lucide-react";
import { Badge } from "@/shared/ui/Badge";
import { Button } from "@/shared/ui/Button";
import { Card } from "@/shared/ui/Card";
import { EmptyState } from "@/shared/ui/EmptyState";
import { Spinner } from "@/shared/ui/Spinner";
import { AddressForm } from "@/features/addresses/AddressForm";
import { useAddresses } from "@/features/addresses/hooks";
import { useCartStore } from "@/features/cart/store";
import { ordersApi, type PaymentInfo, type PromoInfo } from "@/features/orders/api";
import type { OrderQuote, PaymentMethod } from "@/features/orders/types";
import { formatSum } from "@/shared/lib/format";

/**
 * Checkout — terminal step of the buy flow.
 *
 * Two side-by-side concerns:
 *   1. Address selection. If the user has none, the form is rendered inline
 *      so they can create one without leaving the page.
 *   2. Cart summary (read-only — qty edits live on /cart).
 *
 * Submit calls POST /orders/checkout which splits the cart into one Order
 * per Store. After success we redirect to /orders to show the buyer the
 * fresh order(s).
 */
export default function CheckoutPage() {
  const router = useRouter();
  const cart = useCartStore((s) => s.cart);
  const cartLoading = useCartStore((s) => s.loading);
  const fetchCart = useCartStore((s) => s.fetch);

  const { data: addresses, loading: addrLoading, reload: reloadAddresses } = useAddresses();

  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [creatingAddress, setCreatingAddress] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<OrderQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);

  // Payment
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
  const [cardInfo, setCardInfo] = useState<PaymentInfo | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Promo code
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<PromoInfo | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoChecking, setPromoChecking] = useState(false);

  useEffect(() => { fetchCart(); }, [fetchCart]);

  // Load the platform card once (for card payments).
  useEffect(() => {
    ordersApi.paymentInfo().then(setCardInfo).catch(() => setCardInfo(null));
  }, []);

  async function onReceiptChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptError(null);
    setReceiptUploading(true);
    try {
      const url = await ordersApi.uploadReceipt(file);
      setReceiptUrl(url);
    } catch {
      setReceiptError("Chek yuklanmadi — rasm (jpg/png) tanlang va qayta urinib ko'ring.");
    } finally {
      setReceiptUploading(false);
    }
  }

  function copyCard() {
    if (!cardInfo) return;
    navigator.clipboard?.writeText(cardInfo.cardNumber.replace(/\s/g, "")).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => {},
    );
  }

  async function applyPromo() {
    const code = promoInput.trim();
    if (!code) return;
    setPromoError(null);
    setPromoChecking(true);
    try {
      const info = await ordersApi.validatePromo(code);
      const inCart = (cart?.stores ?? []).some((g) => g.store.id === info.storeId);
      if (!inCart) {
        setPromo(null);
        setPromoError(`Bu promokod "${info.storeName}" do'koniga tegishli — savatingizda u yo'q.`);
        return;
      }
      setPromo(info);
    } catch (err) {
      const e = err as { response?: { data?: { message?: string | string[] } } };
      const msg = e.response?.data?.message;
      setPromo(null);
      setPromoError(Array.isArray(msg) ? msg[0] : msg || "Promokod topilmadi");
    } finally {
      setPromoChecking(false);
    }
  }

  function removePromo() {
    setPromo(null);
    setPromoInput("");
    setPromoError(null);
  }

  // Auto-select the default address (or the only one) when the list lands.
  useEffect(() => {
    if (!addresses || selectedAddressId) return;
    const defaultOne = addresses.find((a) => a.isDefault) ?? addresses[0];
    if (defaultOne) setSelectedAddressId(defaultOne.id);
  }, [addresses, selectedAddressId]);

  const isEmpty = !cart || cart.itemCount === 0;
  const hasAddresses = (addresses?.length ?? 0) > 0;
  const cartCount = cart?.itemCount ?? 0;

  // Deliverability + fee preview for the chosen address (TZ §13). Refetched
  // whenever the address or cart contents change.
  useEffect(() => {
    if (!selectedAddressId || cartCount === 0) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    setQuoteLoading(true);
    ordersApi
      .quote(selectedAddressId)
      .then((q) => { if (!cancelled) setQuote(q); })
      .catch(() => { if (!cancelled) setQuote(null); })
      .finally(() => { if (!cancelled) setQuoteLoading(false); });
    return () => { cancelled = true; };
  }, [selectedAddressId, cartCount]);

  const quoteByStore = new Map((quote?.stores ?? []).map((s) => [s.storeId, s]));
  const undeliverable = Boolean(quote && !quote.deliverable);
  // Promo discount preview — applies to the code's store subtotal, capped.
  const promoStoreSubtotal = promo
    ? cart?.stores.find((g) => g.store.id === promo.storeId)?.subtotal ?? 0
    : 0;
  const discountPreview = promo
    ? Math.min(
        Math.round((promoStoreSubtotal * promo.discountPercent) / 100),
        promo.maxDiscount ?? Infinity,
        promoStoreSubtotal,
      )
    : 0;
  const baseTotal = quote ? quote.total : cart?.subtotal ?? 0;
  const displayTotal = Math.max(0, baseTotal - discountPreview);

  // Card payment needs a receipt before the order can be placed.
  const needsReceipt = paymentMethod === "CARD" && !receiptUrl;
  const canSubmit =
    Boolean(selectedAddressId) &&
    !isEmpty &&
    !submitting &&
    !quoteLoading &&
    !undeliverable &&
    !receiptUploading &&
    !needsReceipt;

  async function onSubmit() {
    if (!selectedAddressId || isEmpty) return;
    setError(null);
    setSubmitting(true);
    try {
      await ordersApi.checkout({
        addressId: selectedAddressId,
        notes: notes || undefined,
        paymentMethod,
        receiptUrl: paymentMethod === "CARD" ? receiptUrl ?? undefined : undefined,
        promoCode: promo?.code,
      });
      // Cart is wiped server-side; refresh local store and route to orders.
      await fetchCart();
      router.replace("/orders");
    } catch (err) {
      const e = err as {
        response?: { data?: { message?: string | string[] } };
        request?: unknown;
      };
      const msg = e.response?.data?.message;
      if (msg) {
        setError(Array.isArray(msg) ? msg[0] : msg);
      } else if (e.request) {
        // Request left the app but no response came back — network down or a
        // CORS rejection. Surface it instead of a vague "order failed".
        setError("Serverga ulanib bo'lmadi — internet aloqasini tekshiring va qayta urinib ko'ring.");
      } else {
        setError("Buyurtma yaratilmadi");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if ((cartLoading && !cart) || (addrLoading && !addresses)) {
    return <div className="flex justify-center py-10"><Spinner /></div>;
  }

  return (
    <div className="flex flex-col gap-5 w-full lg:max-w-2xl lg:mx-auto">
      <div className="flex items-center gap-3">
        <Link
          href="/cart"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-surface-3"
          aria-label="Orqaga"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Buyurtma berish</h1>
      </div>

      {isEmpty ? (
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" />}
          title="Savatingiz bo'sh"
          description="Avval katalogdan mahsulot tanlang."
          action={<Link href="/catalog"><Button>Katalogni ochish</Button></Link>}
        />
      ) : (
        <>
          {/* ─── 1. Manzil ────────────────────────────────────────────── */}
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-premium text-white text-[11px] font-bold shadow-cta">1</span>
              Yetkazib berish manzili
            </h2>

            {hasAddresses && !creatingAddress ? (
              <>
                <ul className="flex flex-col gap-2">
                  {addresses!.map((a) => {
                    const selected = selectedAddressId === a.id;
                    return (
                      <li key={a.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedAddressId(a.id)}
                          className={`press w-full rounded-2xl border bg-surface text-left p-3.5 flex gap-3 items-start transition-colors ${
                            selected ? "border-brand-400 ring-2 ring-brand-200 shadow-card" : "border-line hover:border-brand-200"
                          }`}
                        >
                          <span className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                            selected ? "bg-gradient-premium text-white shadow-cta" : "bg-brand-50 text-brand-600"
                          }`}>
                            {selected ? <Check className="h-4 w-4" /> : <MapPin className="h-4 w-4" strokeWidth={1.75} />}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-semibold text-ink truncate">{a.label}</h4>
                              {a.isDefault ? <Badge tone="brand">Asosiy</Badge> : null}
                            </div>
                            <p className="text-sm text-ink-soft line-clamp-2">{a.fullText}</p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <button
                  type="button"
                  onClick={() => setCreatingAddress(true)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline self-start"
                >
                  <Plus className="h-4 w-4" /> Yangi manzil qo&apos;shish
                </button>
              </>
            ) : (
              <Card>
                <div className="p-4">
                  {!hasAddresses ? (
                    <p className="text-sm text-ink-muted mb-3">
                      Hali manzil saqlanmagan. Birinchi manzilingizni qo&apos;shing.
                    </p>
                  ) : null}
                  <AddressForm
                    defaultAsDefault={!hasAddresses}
                    onSaved={async (a) => {
                      setCreatingAddress(false);
                      await reloadAddresses();
                      setSelectedAddressId(a.id);
                    }}
                    onCancel={hasAddresses ? () => setCreatingAddress(false) : undefined}
                  />
                </div>
              </Card>
            )}
          </section>

          {/* ─── 2. Cart summary ─────────────────────────────────────── */}
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-premium text-white text-[11px] font-bold shadow-cta">2</span>
              Buyurtma tarkibi
            </h2>
            {cart!.stores.map((group) => (
              <Card key={group.store.id}>
                <div className="p-4 border-b border-line-soft flex items-center gap-3">
                  <Store className="h-4 w-4 text-brand-600 shrink-0" strokeWidth={1.75} />
                  <h3 className="text-sm font-semibold text-ink truncate flex-1">{group.store.name}</h3>
                  <p className="text-xs text-ink-muted shrink-0">{formatSum(group.subtotal)}</p>
                </div>
                <ul className="divide-y divide-line-soft">
                  {group.items.map((item) => (
                    <li key={item.id} className="p-3 flex items-center gap-3 text-sm">
                      <span className="text-ink-muted shrink-0">{item.qty}×</span>
                      <span className="flex-1 min-w-0 truncate text-ink">{item.product.title}</span>
                      <span className="text-ink shrink-0">{formatSum(item.subtotal)}</span>
                    </li>
                  ))}
                </ul>
                {(() => {
                  const q = quoteByStore.get(group.store.id);
                  if (!selectedAddressId) {
                    return (
                      <p className="text-[11px] text-ink-faint p-3 border-t border-line-soft">
                        Manzil tanlang — yetkazib berish narxi hisoblanadi.
                      </p>
                    );
                  }
                  if (quoteLoading && !q) {
                    return (
                      <p className="text-[11px] text-ink-faint p-3 border-t border-line-soft">
                        Yetkazib berish hisoblanmoqda…
                      </p>
                    );
                  }
                  if (!q) {
                    return (
                      <p className="text-[11px] text-ink-faint p-3 border-t border-line-soft">
                        Yetkazib berish narxi manzil bo&apos;yicha hisoblanadi.
                      </p>
                    );
                  }
                  if (!q.deliverable) {
                    return (
                      <p className="p-3 border-t border-line-soft text-xs text-danger flex items-start gap-2">
                        <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                        <span>{q.reason ?? "Bu manzilga yetkazib bera olmaymiz"}</span>
                      </p>
                    );
                  }
                  return (
                    <p className="text-[11px] text-ink-muted p-3 border-t border-line-soft">
                      Yetkazib berish: {formatSum(q.deliveryFee)}
                      {q.distanceKm !== null ? ` · ${q.distanceKm} km` : ""}
                    </p>
                  );
                })()}
              </Card>
            ))}
          </section>

          {/* ─── 3. Notes ────────────────────────────────────────────── */}
          <section className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-premium text-white text-[11px] font-bold shadow-cta">3</span>
              Eslatma (ixtiyoriy)
            </h2>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
              rows={2}
              placeholder="Sotuvchiga eslatma — alergiya, qadoqlash, va h.k."
              className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink placeholder:text-ink-faint focus:outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
            />
          </section>

          {/* ─── 4. To'lov + submit ──────────────────────────────────── */}
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gradient-premium text-white text-[11px] font-bold shadow-cta">4</span>
              To&apos;lov
            </h2>

            {/* Method selector */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPaymentMethod("COD")}
                className={`press flex items-center gap-2.5 rounded-2xl border p-3.5 text-left transition-colors ${
                  paymentMethod === "COD"
                    ? "border-brand-400 ring-2 ring-brand-200 bg-brand-50"
                    : "border-line bg-surface hover:border-brand-200"
                }`}
              >
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-brand-600 shadow-card">
                  <Banknote className="h-4.5 w-4.5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink">Naqd</span>
                  <span className="block text-[11px] text-ink-muted">Yetkazib berishda</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod("CARD")}
                className={`press flex items-center gap-2.5 rounded-2xl border p-3.5 text-left transition-colors ${
                  paymentMethod === "CARD"
                    ? "border-brand-400 ring-2 ring-brand-200 bg-brand-50"
                    : "border-line bg-surface hover:border-brand-200"
                }`}
              >
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-brand-600 shadow-card">
                  <CreditCard className="h-4.5 w-4.5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink">Karta</span>
                  <span className="block text-[11px] text-ink-muted">O&apos;tkazma + chek</span>
                </span>
              </button>
            </div>

            {/* Card details + receipt upload */}
            {paymentMethod === "CARD" ? (
              <Card>
                <div className="p-4 flex flex-col gap-3">
                  <div className="rounded-2xl bg-gradient-premium p-4 text-white shadow-cta">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-white/80">
                      Shu kartaga o&apos;tkazing
                    </p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="text-lg font-bold tracking-wide tabular-nums">
                        {cardInfo?.cardNumber ?? "···· ···· ···· ····"}
                      </span>
                      <button
                        type="button"
                        onClick={copyCard}
                        className="press inline-flex h-8 items-center gap-1 rounded-lg bg-white/20 px-2.5 text-xs font-semibold"
                      >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copied ? "Nusxa olindi" : "Nusxa"}
                      </button>
                    </div>
                    {cardInfo?.cardHolder ? (
                      <p className="mt-1 text-xs text-white/90">{cardInfo.cardHolder}</p>
                    ) : null}
                  </div>

                  {cardInfo?.note ? (
                    <p className="text-xs text-ink-muted leading-relaxed">{cardInfo.note}</p>
                  ) : null}

                  {/* Receipt upload */}
                  <div className="flex flex-col gap-2">
                    <span className="text-sm font-medium text-ink-soft">Chek (skrinshot)</span>
                    {receiptUrl ? (
                      <div className="flex items-center gap-3 rounded-xl border border-line p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={receiptUrl} alt="Chek" className="h-16 w-16 rounded-lg object-cover" />
                        <span className="flex-1 inline-flex items-center gap-1.5 text-sm font-medium text-success">
                          <Check className="h-4 w-4" /> Chek yuklandi
                        </span>
                        <label className="press cursor-pointer text-xs font-semibold text-brand-700 hover:underline">
                          O&apos;zgartirish
                          <input type="file" accept="image/*" className="hidden" onChange={onReceiptChange} />
                        </label>
                      </div>
                    ) : (
                      <label className="press flex h-24 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-line bg-surface-3 text-center text-ink-muted hover:border-brand-300">
                        {receiptUploading ? (
                          <Spinner size="sm" />
                        ) : (
                          <>
                            <Upload className="h-5 w-5 text-brand-500" />
                            <span className="text-xs font-medium">Chek rasmini yuklang</span>
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={onReceiptChange}
                          disabled={receiptUploading}
                        />
                      </label>
                    )}
                    {receiptError ? (
                      <p className="text-xs text-danger">{receiptError}</p>
                    ) : (
                      <p className="text-[11px] text-ink-faint">
                        Admin chekni tekshirib, to&apos;lovni tasdiqlaydi.
                      </p>
                    )}
                  </div>
                </div>
              </Card>
            ) : (
              <Card>
                <div className="p-4 text-sm">
                  <p className="font-medium text-ink">Naqd (yetkazib berishda)</p>
                  <p className="text-ink-muted mt-1">Buyurtmani kuryerga naqd to&apos;laysiz.</p>
                </div>
              </Card>
            )}
          </section>

          {undeliverable ? (
            <Card>
              <div className="p-4 flex items-start gap-3 text-sm text-danger">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium">Bu manzilga yetkazib bera olmaymiz</p>
                  <p className="text-ink-muted mt-0.5">
                    Boshqa manzil tanlang yoki yetkazib berish radiusidagi sotuvchidan buyurtma bering.
                  </p>
                </div>
              </div>
            </Card>
          ) : null}

          {error ? (
            <Card>
              <div className="p-4 flex items-start gap-3 text-sm text-danger">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            </Card>
          ) : null}

          {/* Promokod */}
          <Card>
            <div className="p-4 flex flex-col gap-2">
              <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
                <Tag className="h-4 w-4 text-brand-600" /> Promokod
              </h2>
              {promo ? (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-green-50 px-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-success">
                      {promo.code} · −{promo.discountPercent}%
                    </span>
                    <span className="block text-[11px] text-ink-muted truncate">
                      {promo.storeName}
                      {promo.maxDiscount ? ` · maks. ${formatSum(promo.maxDiscount)}` : ""}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={removePromo}
                    aria-label="Promokodni olib tashlash"
                    className="press inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => { if (e.key === "Enter") applyPromo(); }}
                    placeholder="Promokodni kiriting"
                    className="h-11 flex-1 rounded-xl border border-line bg-surface px-3.5 text-sm uppercase text-ink placeholder:text-ink-faint placeholder:normal-case focus:outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
                  />
                  <Button
                    variant="secondary"
                    onClick={applyPromo}
                    loading={promoChecking}
                    disabled={!promoInput.trim()}
                  >
                    Qo&apos;llash
                  </Button>
                </div>
              )}
              {promoError ? <p className="text-xs text-danger">{promoError}</p> : null}
            </div>
          </Card>

          <Card className="sticky bottom-20 lg:bottom-4 z-20">
            <div className="p-4 flex flex-col gap-3">
              <div className="flex flex-col gap-1.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">Mahsulotlar</span>
                  <span className="text-ink tabular-nums">{formatSum(cart!.subtotal)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-muted">Yetkazib berish</span>
                  <span className="text-ink tabular-nums">
                    {quoteLoading && !quote ? "…" : quote ? formatSum(quote.deliveryTotal) : "—"}
                  </span>
                </div>
                {discountPreview > 0 ? (
                  <div className="flex items-center justify-between text-success">
                    <span className="inline-flex items-center gap-1">
                      <Tag className="h-3.5 w-3.5" /> Chegirma ({promo!.code})
                    </span>
                    <span className="font-semibold tabular-nums">−{formatSum(discountPreview)}</span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between pt-2 border-t border-line-soft">
                  <span className="font-semibold text-ink">Jami</span>
                  <span className="text-xl font-bold text-ink tabular-nums">
                    {formatSum(displayTotal)}
                  </span>
                </div>
              </div>
              <Button
                block
                size="lg"
                onClick={onSubmit}
                disabled={!canSubmit}
                loading={submitting}
                rightIcon={!submitting ? <Check className="h-5 w-5" /> : undefined}
              >
                Tasdiqlash
              </Button>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
