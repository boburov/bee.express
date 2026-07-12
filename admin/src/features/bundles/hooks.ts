"use client";

import { useCallback, useEffect, useState } from "react";
import { bundlesApi, type BundleListQuery } from "./api";
import type { Paginated } from "@/features/moderation/types";
import type { BundleListItem } from "./types";

export function useBundles(query: BundleListQuery = {}) {
  const [data, setData] = useState<Paginated<BundleListItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await bundlesApi.list(query));
    } catch (e) {
      setError(extractMsg(e));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.page, query.pageSize, query.q, query.storeId]);

  useEffect(() => { reload(); }, [reload]);
  return { data, loading, error, reload };
}

function extractMsg(err: unknown): string {
  const e = err as { response?: { data?: { message?: string | string[] } } };
  const msg = e.response?.data?.message;
  if (Array.isArray(msg)) return msg[0] ?? "Xatolik";
  return typeof msg === "string" ? msg : "Xatolik yuz berdi";
}
