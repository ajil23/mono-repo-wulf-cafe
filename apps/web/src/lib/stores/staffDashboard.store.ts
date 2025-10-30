import { create } from "zustand";

// Activity types matching socket events
export type ActivityType =
  | "order"
  | "ready"
  | "reservation"
  | "completed"
  | "cleanup";

export interface Activity {
  id: string;
  type: ActivityType;
  action: string;
  table?: string;
  time: string;
  timestamp: number;
}

interface StaffDashboardStore {
  activities: Activity[];
  addActivity: (activity: Omit<Activity, "id" | "timestamp">) => void;
  clearActivities: () => void;
}

const MAX_ACTIVITIES = 20; // Keep only last 20 activities

export const useStaffDashboardStore = create<StaffDashboardStore>((set) => ({
  activities: [],

  addActivity: (activity) => {
    const newActivity: Activity = {
      ...activity,
      id: `activity_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
    };

    set((state) => {
      // Add new activity at the beginning
      const updatedActivities = [newActivity, ...state.activities];

      // Keep only MAX_ACTIVITIES (FIFO)
      if (updatedActivities.length > MAX_ACTIVITIES) {
        updatedActivities.pop();
      }

      return { activities: updatedActivities };
    });
  },

  clearActivities: () => set({ activities: [] }),
}));
