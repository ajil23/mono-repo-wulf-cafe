import { useQuery, useMutation } from "@tanstack/react-query";
import { menuApi } from "@/lib/api/menu.api";

export function useCustomerMenu() {
  return useQuery({
    queryKey: ["menu", "customer"],
    queryFn: () => menuApi.getCustomerMenu(),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
}

export function useMenuItemsByCategory(categorySlug: string) {
  return useQuery({
    queryKey: ["menu", "category", categorySlug],
    queryFn: () => menuApi.getMenuItemsByCategory(categorySlug),
    enabled: !!categorySlug,
    staleTime: 5 * 60 * 1000,
  });
}

export function useMenuItemDetail(itemId: number) {
  return useQuery({
    queryKey: ["menu", "item", itemId],
    queryFn: () => menuApi.getMenuItemDetail(itemId),
    enabled: !!itemId && itemId > 0,
    staleTime: 5 * 60 * 1000,
  });
}

export function useValidateItems() {
  return useMutation({
    mutationFn: (itemIds: number[]) => menuApi.validateItemsForOrder(itemIds),
  });
}

export function useSearchMenu(query: string, categorySlug?: string) {
  return useQuery({
    queryKey: ["menu", "search", query, categorySlug],
    queryFn: () => menuApi.searchMenuItems(query, categorySlug),
    enabled: query.length >= 2,
    staleTime: 2 * 60 * 1000, // 2 minutes for search
  });
}

export function useFeaturedItems(limit: number = 10) {
  return useQuery({
    queryKey: ["menu", "featured", limit],
    queryFn: () => menuApi.getFeaturedMenuItems(limit),
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

export function useCheckItemAvailability(itemId: number) {
  return useQuery({
    queryKey: ["menu", "availability", itemId],
    queryFn: () => menuApi.checkItemAvailability(itemId),
    enabled: !!itemId && itemId > 0,
    staleTime: 30 * 1000, // 30 seconds - real-time availability
    refetchInterval: 30 * 1000, // Auto-refresh every 30 seconds
  });
}
