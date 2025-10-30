import { create } from "zustand";

interface SocketStore {
  isConnected: boolean;
  setConnected: (value: boolean) => void;
}

export const useSocketStore = create<SocketStore>((set) => ({
  isConnected: false,
  setConnected: (value) => set({ isConnected: value }),
}));
