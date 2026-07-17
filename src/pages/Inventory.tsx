import React, { useState } from 'react';
import { PageTransition } from '../components/PageTransition';
import { Search, SlidersHorizontal, Package, AlertCircle } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion } from 'motion/react';
import { useInventoryStore } from '../store/inventoryStore';

export function Inventory() {
  const [activeTab, setActiveTab] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  
  const { currentItems } = useInventoryStore();

  const filteredItems = currentItems.filter(item => 
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.company && item.company.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <PageTransition className="px-6 pt-12 pb-32">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white mb-6">Inventory</h1>
        
        {/* Search Bar */}
        <div className="flex items-center space-x-3">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <Search size={20} className="text-zinc-400" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search medicines..."
              className="w-full h-12 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl pl-11 pr-4 text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600 transition-shadow"
            />
          </div>
          <button className="w-12 h-12 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl flex items-center justify-center text-zinc-900 dark:text-white shadow-sm">
            <SlidersHorizontal size={20} />
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex space-x-2 overflow-x-auto pb-4 mb-2 scrollbar-hide">
        {['All', 'Low Stock', 'Expiring', 'Categories'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              "whitespace-nowrap px-5 py-2.5 rounded-full font-medium text-sm transition-colors",
              activeTab === tab 
                ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-900" 
                : "bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800"
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="space-y-4">
        {filteredItems.length === 0 ? (
          <div className="text-center py-20 bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800">
            <Package size={48} className="mx-auto text-zinc-300 dark:text-zinc-700 mb-4" />
            <p className="text-zinc-500 dark:text-zinc-400">No items found.</p>
          </div>
        ) : filteredItems.map((item, i) => (
          <motion.div 
            whileTap={{ scale: 0.98 }}
            key={item.id + i} 
            className="bg-white dark:bg-zinc-900 p-5 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm flex items-center justify-between"
          >
            <div className="flex items-center space-x-4">
              <div className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center",
                item.qty < 20 ? "bg-red-100 dark:bg-red-900/30 text-red-600" : "bg-blue-100 dark:bg-blue-900/30 text-blue-600"
              )}>
                {item.qty < 20 ? <AlertCircle size={24} /> : <Package size={24} />}
              </div>
              <div>
                <h3 className="font-semibold text-zinc-900 dark:text-white text-lg leading-tight">{item.name}</h3>
                <p className="text-zinc-500 dark:text-zinc-400 text-sm mt-0.5">{item.company || 'Unknown category'}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-bold text-xl text-zinc-900 dark:text-white">{item.qty}</p>
              <p className="text-zinc-500 dark:text-zinc-400 text-xs font-medium uppercase tracking-wider mt-0.5">Units</p>
            </div>
          </motion.div>
        ))}
      </div>
    </PageTransition>
  );
}
