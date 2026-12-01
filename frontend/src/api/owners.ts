import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

export interface Owner {
  id: number;
  name: string;
  is_default: boolean;
  asset_count: number;
}

export interface OwnersResponse {
  owners: Owner[];
}

export function useOwners() {
  return useQuery<OwnersResponse>({
    queryKey: ["owners"],
    queryFn: () => api.get("/owners"),
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateOwner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api.post<Owner>("/owners", { name }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["owners"] });
    },
  });
}

export function useRenameOwner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) =>
      api.put<Owner>(`/owners/${id}`, { name }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["owners"] });
      void queryClient.invalidateQueries({ queryKey: ["assets"] });
    },
  });
}

export function useDeleteOwner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<void>(`/owners/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["owners"] });
    },
  });
}
