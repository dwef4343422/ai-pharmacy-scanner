import { useState, useMemo } from 'react';
import { Search, Package, AlertTriangle, Edit2, Trash2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';

export default function Inventory() {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'name' | 'quantity' | 'expiry'>('name');

  // Fetch all medicines
  const medicinesQuery = trpc.medicine.getAll.useQuery();

  // Fetch inventory
  const inventoryQuery = trpc.medicine.getInventory.useQuery({ medicineId: 0 });

  // Mock categories for filter
  const categories = [
    'all',
    'Antibiotic',
    'Pain Relief',
    'Cardiovascular',
    'Diabetes',
    'Respiratory',
    'Allergy',
    'Psychiatric',
    'Vitamin',
    'GI',
  ];

  // Filter and sort medicines
  const filteredMedicines = useMemo(() => {
    if (!medicinesQuery.data) return [];

    let filtered = medicinesQuery.data;

    // Apply search filter
    if (searchQuery) {
      filtered = filtered.filter(
        (m) =>
          m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          m.genericName?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Apply category filter
    if (categoryFilter !== 'all') {
      filtered = filtered.filter((m) => m.category === categoryFilter);
    }

    // Apply sorting
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'quantity':
          return (b.dosage?.localeCompare(a.dosage || '') || 0);
        case 'expiry':
          return a.barcode?.localeCompare(b.barcode || '') || 0;
        default:
          return 0;
      }
    });

    return filtered;
  }, [medicinesQuery.data, searchQuery, categoryFilter, sortBy]);

  const isLoading = medicinesQuery.isLoading;
  const isEmpty = filteredMedicines.length === 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Package className="w-6 h-6 text-blue-600" />
              <h1 className="text-3xl font-bold text-slate-900">Inventory</h1>
            </div>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white">
              <Plus className="w-4 h-4 mr-2" />
              Add Medicine
            </Button>
          </div>
          <p className="text-slate-600">Manage and track medicine stock levels</p>
        </div>

        {/* Filters */}
        <Card className="p-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                type="text"
                placeholder="Search medicine..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Category Filter */}
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat === 'all' ? 'All Categories' : cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Sort By */}
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as any)}>
              <SelectTrigger>
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="name">Name</SelectItem>
                <SelectItem value="quantity">Quantity</SelectItem>
                <SelectItem value="expiry">Expiry</SelectItem>
              </SelectContent>
            </Select>

            {/* Clear Filters */}
            {(searchQuery || categoryFilter !== 'all') && (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('all');
                }}
              >
                Clear Filters
              </Button>
            )}
          </div>
        </Card>

        {/* Results */}
        {isLoading ? (
          <Card className="p-8 text-center">
            <p className="text-slate-600">Loading inventory...</p>
          </Card>
        ) : isEmpty ? (
          <Card className="p-8 text-center border-dashed">
            <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-600">No medicines found matching your filters</p>
          </Card>
        ) : (
          <div className="space-y-3">
            <div className="text-sm text-slate-600 mb-4">
              Showing {filteredMedicines.length} of {medicinesQuery.data?.length} medicines
            </div>

            {filteredMedicines.map((medicine) => (
              <Card key={medicine.id} className="p-4 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-semibold text-slate-900">{medicine.name}</h3>
                      {medicine.dosage && (
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                          {medicine.dosage}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      {medicine.genericName && (
                        <div>
                          <p className="text-slate-600">Generic Name</p>
                          <p className="font-medium text-slate-900">{medicine.genericName}</p>
                        </div>
                      )}

                      {medicine.category && (
                        <div>
                          <p className="text-slate-600">Category</p>
                          <p className="font-medium text-slate-900">{medicine.category}</p>
                        </div>
                      )}

                      {medicine.manufacturer && (
                        <div>
                          <p className="text-slate-600">Manufacturer</p>
                          <p className="font-medium text-slate-900">{medicine.manufacturer}</p>
                        </div>
                      )}

                      {medicine.barcode && (
                        <div>
                          <p className="text-slate-600">Barcode</p>
                          <p className="font-mono text-slate-900 text-xs">{medicine.barcode}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 ml-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toast.info('Edit functionality coming soon')}
                    >
                      <Edit2 className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toast.info('Delete functionality coming soon')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
