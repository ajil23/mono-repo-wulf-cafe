import { create } from "zustand";
import { persist } from "zustand/middleware";

// Staff user interface
interface StaffUser {
  id: number;
  username: string;
  email: string;
  role: {
    id: number;
    name: string;
  };
}

// Store interface
interface StaffStore {
  // State
  user: StaffUser | null;
  token: string | null;
  isAuthenticated: boolean;
  hasHydrated: boolean;

  // Actions
  setAuth: (user: StaffUser, token: string) => void;
  clearAuth: () => void;

  // Helper untuk check permission
  hasRole: (...roles: string[]) => boolean;
}

export const useStaffStore = create<StaffStore>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      hasHydrated: false,

      setAuth: (user, token) => {
        if (typeof window !== "undefined") {
          localStorage.setItem("auth_token", token);
        }
        set({ user, token, isAuthenticated: true });
      },

      clearAuth: () => {
        if (typeof window !== "undefined") {
          localStorage.removeItem("auth_token");
        }
        set({ user: null, token: null, isAuthenticated: false });
      },

      hasRole: (...roles) => {
        const { user } = get();
        if (!user) return false;
        return roles.includes(user.role.name);
      },
    }),
    {
      name: "wulfcafe-staff",
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) state.hasHydrated = true;
      },
    }
  )
);
