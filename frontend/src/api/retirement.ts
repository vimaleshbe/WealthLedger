import { useQuery } from "@tanstack/react-query";
import { api } from "./client";
import type { RetirementList, RetirementSummary } from "../types";

export function useRetirementAccounts() {
  return useQuery<RetirementList>({
    queryKey: ["retirement"],
    queryFn: () => api.get("/retirement"),
  });
}

export function useRetirementSummary(assetId: number | undefined) {
  return useQuery<RetirementSummary>({
    queryKey: ["retirement", assetId, "summary"],
    queryFn: () => api.get(`/retirement/${assetId}/summary`),
    enabled: !!assetId,
  });
}
