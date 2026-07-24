"use client";

import { useCallback, useEffect, useState } from "react";
import { paymentsApi, type PaymentsQuery } from "./api";
import type { PaymentsResponse } from "./types";

export function usePayments(query: PaymentsQuery = {}) {
  const [data, setData] = useState<PaymentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await paymentsApi.list(query));
    } catch (e) {
      setError(extractMsg(e));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.status, query.page, query.pageSize]);

  useEffect(() => { reload(); }, [reload]);
  return { data, loading, error, reload };
}

function extractMsg(err: unknown): string {
  const e = err as { response?: { data?: { message?: string | string[] } } };
  const msg = e.response?.data?.message;
  if (Array.isArray(msg)) return msg[0] ?? "Xatolik";
  return typeof msg === "string" ? msg : "Xatolik yuz berdi";
}
