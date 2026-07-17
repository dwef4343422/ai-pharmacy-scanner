import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface InventoryItem {
  id: string;
  name: string;
  company?: string;
  barcode?: string;
  batchNumber?: string;
  expiry?: string;
  qty: number;
  confidence?: number;
}

export interface InventorySnapshot {
  id: string;
  timestamp: number;
  items: InventoryItem[];
}

export interface InventoryDiff {
  id: string;
  itemName: string;
  oldQty: number;
  newQty: number;
  delta: number;
}

interface InventoryState {
  snapshots: InventorySnapshot[];
  currentItems: InventoryItem[];
  addSnapshot: (items: InventoryItem[]) => void;
  getDiff: (oldSnapshotId: string, newSnapshotId: string) => InventoryDiff[];
  getLatestDiff: () => InventoryDiff[];
  clearInventory: () => void;
}

export const useInventoryStore = create<InventoryState>()(
  persist(
    (set, get) => ({
      snapshots: [],
      currentItems: [],

      addSnapshot: (newItems: InventoryItem[]) => {
        set((state) => {
          // Merge items into current inventory state
          const mergedItems = [...state.currentItems];
          
          newItems.forEach(newItem => {
            const existingIdx = mergedItems.findIndex(
              i => i.name === newItem.name && i.company === newItem.company && i.barcode === newItem.barcode
            );
            if (existingIdx >= 0) {
              mergedItems[existingIdx] = {
                ...mergedItems[existingIdx],
                qty: mergedItems[existingIdx].qty + newItem.qty
              };
            } else {
              mergedItems.push({ ...newItem });
            }
          });

          const newSnapshot: InventorySnapshot = {
            id: Date.now().toString(),
            timestamp: Date.now(),
            items: [...mergedItems]
          };

          return {
            currentItems: mergedItems,
            snapshots: [...state.snapshots, newSnapshot]
          };
        });
      },

      clearInventory: () => {
        set({ currentItems: [], snapshots: [] });
      },

      getDiff: (oldSnapshotId: string, newSnapshotId: string) => {
        const { snapshots } = get();
        const oldSnap = snapshots.find(s => s.id === oldSnapshotId);
        const newSnap = snapshots.find(s => s.id === newSnapshotId);

        if (!newSnap) return [];

        const oldMap = new Map(oldSnap?.items.map(i => [i.name + i.company, i.qty]) || []);
        const diffs: InventoryDiff[] = [];

        newSnap.items.forEach(newItem => {
          const key = newItem.name + newItem.company;
          const oldQty = oldMap.get(key) || 0;
          if (newItem.qty !== oldQty) {
            diffs.push({
              id: newItem.id,
              itemName: newItem.name,
              oldQty,
              newQty: newItem.qty,
              delta: newItem.qty - oldQty
            });
          }
          oldMap.delete(key);
        });

        oldMap.forEach((oldQty, key) => {
          diffs.push({
            id: key, // Approximation
            itemName: key,
            oldQty,
            newQty: 0,
            delta: -oldQty
          });
        });

        return diffs;
      },

      getLatestDiff: () => {
        const { snapshots } = get();
        if (snapshots.length < 2) {
          if (snapshots.length === 1) {
            return snapshots[0].items.map(i => ({
              id: i.id,
              itemName: i.name,
              oldQty: 0,
              newQty: i.qty,
              delta: i.qty
            }));
          }
          return [];
        }
        const current = snapshots[snapshots.length - 1];
        const previous = snapshots[snapshots.length - 2];
        return get().getDiff(previous.id, current.id);
      }
    }),
    {
      name: 'scanrx-inventory-storage'
    }
  )
);
