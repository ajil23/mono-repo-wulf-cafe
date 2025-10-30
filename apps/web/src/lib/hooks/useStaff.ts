"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { staffApi } from "../api/staff.api";
import { useStaffStore } from "../stores/staff.store";

export function useStaffAuth() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setAuth, clearAuth, user, isAuthenticated, hasRole } =
    useStaffStore();

  // Fungsi helper redirect berdasarkan role
  const redirectByRole = (role: string) => {
    switch (role) {
      case "ADMIN":
        router.push("/admin/dashboard");
        break;
      case "HEADCHEF":
        router.push("/staff/kitchen");
        break;
      case "CHEF":
        router.push("/staff/kitchen");
        break;
      case "CASHIER":
        router.push("/staff/cashier");
        break;
      case "WAITER":
        router.push("/staff/floor");
        break;
      default:
        router.push("/staff/dashboard");
        break;
    }
  };

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: ({
      username,
      password,
    }: {
      username: string;
      password: string;
    }) => staffApi.login(username, password),
    onSuccess: (data) => {
      setAuth(data.staff, data.accessToken);
      toast.success(`Selamat datang, ${data.staff.username}!`);

      redirectByRole(data.staff.role.name);
    },
    onError: (error: any) => {
      toast.error(error.message || "Login gagal");
    },
  });

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: staffApi.logout,
    onSuccess: () => {
      clearAuth();
      queryClient.clear();
      toast.success("Berhasil logout");
      router.push("/login");
    },
    onError: (error: any) => {
      clearAuth();
      queryClient.clear();
      toast.error("Logout error, but session cleared");
      router.push("/login");
    },
  });

  return {
    // State
    user,
    isAuthenticated,
    hasRole,

    // Mutations
    login: loginMutation.mutateAsync,
    logout: logoutMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    isLoggingOut: logoutMutation.isPending,
  };
}
