import React from 'react';
import { PageTransition } from '../components/PageTransition';
import { useInventoryStore } from '../store/inventoryStore';
import { Clock, TrendingUp, TrendingDown, Package, FileDiff, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';

export function History() {
  const { snapshots, getDiff } = useInventoryStore();

  return (
    <PageTransition className="bg-zinc-50 dark:bg-zinc-950 px-6 pt-12 pb-32 min-h-screen">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">History</h1>
        <p className="text-zinc-500 dark:text-zinc-400 mt-2">Past scans and inventory reports.</p>
      </header>

      {snapshots.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <div className="w-16 h-16 bg-zinc-100 dark:bg-zinc-800 rounded-full flex items-center justify-center text-zinc-400 mb-4">
            <Clock size={28} />
          </div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-white mb-2">No History Yet</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-[200px]">Scan items to create your first inventory snapshot.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Reverse order to show newest first */}
          {[...snapshots].reverse().map((snapshot, index, arr) => {
            // Find the previous snapshot in time (which is the next item in this reversed array)
            const previousSnapshot = arr[index + 1];
            const diffs = previousSnapshot ? getDiff(previousSnapshot.id, snapshot.id) : snapshot.items.map(i => ({
              id: i.id,
              itemName: i.name,
              oldQty: 0,
              newQty: i.qty,
              delta: i.qty
            }));

            return (
              <div key={snapshot.id} className="relative">
                {/* Timeline connector */}
                {index !== arr.length - 1 && (
                  <div className="absolute left-7 top-14 bottom-[-24px] w-[2px] bg-zinc-200 dark:bg-zinc-800" />
                )}
                
                <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 shadow-sm border border-zinc-200 dark:border-zinc-800 relative z-10">
                  <div className="flex items-center justify-between mb-4 pb-4 border-b border-zinc-100 dark:border-zinc-800">
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-900/30 rounded-full flex items-center justify-center text-indigo-600 dark:text-indigo-400 z-10">
                        <Clock size={18} />
                      </div>
                      <div>
                        <p className="font-semibold text-zinc-900 dark:text-white">
                          {new Date(snapshot.timestamp).toLocaleString()}
                        </p>
                        <p className="text-xs text-zinc-500">Version ID: {snapshot.id.slice(-5)}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-1 text-sm font-medium text-zinc-500 bg-zinc-50 dark:bg-zinc-950 px-3 py-1.5 rounded-full">
                      <Package size={14} />
                      <span>{snapshot.items.length} items</span>
                    </div>
                  </div>

                  <div className="space-y-3 pl-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center">
                      <FileDiff size={14} className="mr-1" /> Changes
                    </h4>
                    
                    {diffs.length === 0 ? (
                      <p className="text-sm text-zinc-500 italic px-2">No changes in this version.</p>
                    ) : (
                      <div className="space-y-2">
                        {diffs.map((diff, i) => (
                          <div key={i} className="flex items-center justify-between text-sm p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-950/50">
                            <span className="font-medium text-zinc-900 dark:text-white truncate pr-4">
                              {diff.itemName}
                            </span>
                            <div className="flex items-center space-x-3 shrink-0">
                              <span className="text-zinc-500">{diff.oldQty} → {diff.newQty}</span>
                              {diff.delta > 0 ? (
                                <span className="flex items-center text-green-600 dark:text-green-400 font-bold bg-green-100 dark:bg-green-900/30 px-2 py-1 rounded-lg">
                                  <TrendingUp size={14} className="mr-1" /> +{diff.delta}
                                </span>
                              ) : diff.delta < 0 ? (
                                <span className="flex items-center text-red-600 dark:text-red-400 font-bold bg-red-100 dark:bg-red-900/30 px-2 py-1 rounded-lg">
                                  <TrendingDown size={14} className="mr-1" /> {diff.delta}
                                </span>
                              ) : (
                                <span className="text-zinc-400 font-bold px-2 py-1">0</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </PageTransition>
  );
}
