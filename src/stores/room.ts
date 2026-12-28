import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type RoomStore = {
  lastCode: string;
  // Entries added from this device, which it may remove
  ownEntryIds: string[];
  setLastCode: (code: string) => void;
  addOwnEntry: (id: string) => void;
};

export const useRoomStore = create<RoomStore>()(
  persist(
    (set) => ({
      lastCode: "",
      ownEntryIds: [],
      setLastCode: (lastCode) =>
        set((state) =>
          state.lastCode === lastCode ? state : { lastCode, ownEntryIds: [] },
        ),
      addOwnEntry: (id) =>
        set((state) => ({
          ownEntryIds: [...new Set([...state.ownEntryIds, id])],
        })),
    }),
    { name: "room", storage: createJSONStorage(() => localStorage) },
  ),
);
