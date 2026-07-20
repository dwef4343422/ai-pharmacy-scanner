import { BarChart3, AlertTriangle, Package, TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { trpc } from '@/lib/trpc';

export default function Dashboard() {
  // Fetch all medicines for stats
  const medicinesQuery = trpc.medicine.getAll.useQuery();

  const isLoading = medicinesQuery.isLoading;
  const medicines = medicinesQuery.data || [];

  // Calculate stats
  const stats = {
    totalMedicines: medicines.length,
    categories: new Set(medicines.map((m) => m.category)).size,
    manufacturers: new Set(medicines.map((m) => m.manufacturer)).size,
    withBarcode: medicines.filter((m) => m.barcode).length,
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-2">
            <BarChart3 className="w-6 h-6 text-blue-600" />
            <h1 className="text-3xl font-bold text-slate-900">Dashboard</h1>
          </div>
          <p className="text-slate-600">Pharmacy inventory overview and analytics</p>
        </div>

        {/* Stats Grid */}
        {isLoading ? (
          <Card className="p-8 text-center">
            <p className="text-slate-600">Loading dashboard...</p>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              {/* Total Medicines */}
              <Card className="p-6 border-l-4 border-l-blue-500">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-slate-600 mb-1">Total Medicines</p>
                    <p className="text-3xl font-bold text-slate-900">{stats.totalMedicines}</p>
                  </div>
                  <Package className="w-8 h-8 text-blue-600 opacity-50" />
                </div>
              </Card>

              {/* Categories */}
              <Card className="p-6 border-l-4 border-l-green-500">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-slate-600 mb-1">Categories</p>
                    <p className="text-3xl font-bold text-slate-900">{stats.categories}</p>
                  </div>
                  <TrendingUp className="w-8 h-8 text-green-600 opacity-50" />
                </div>
              </Card>

              {/* Manufacturers */}
              <Card className="p-6 border-l-4 border-l-purple-500">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-slate-600 mb-1">Manufacturers</p>
                    <p className="text-3xl font-bold text-slate-900">{stats.manufacturers}</p>
                  </div>
                  <Package className="w-8 h-8 text-purple-600 opacity-50" />
                </div>
              </Card>

              {/* With Barcode */}
              <Card className="p-6 border-l-4 border-l-amber-500">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-slate-600 mb-1">With Barcode</p>
                    <p className="text-3xl font-bold text-slate-900">{stats.withBarcode}</p>
                    <p className="text-xs text-slate-600 mt-1">
                      {Math.round((stats.withBarcode / stats.totalMedicines) * 100)}% coverage
                    </p>
                  </div>
                  <AlertTriangle className="w-8 h-8 text-amber-600 opacity-50" />
                </div>
              </Card>
            </div>

            {/* Category Distribution */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              {/* Top Categories */}
              <Card className="p-6">
                <h2 className="text-lg font-semibold text-slate-900 mb-4">Top Categories</h2>
                <div className="space-y-3">
                  {Object.entries(
                    medicines.reduce(
                      (acc, m) => {
                        const cat = m.category || 'Uncategorized';
                        acc[cat] = (acc[cat] || 0) + 1;
                        return acc;
                      },
                      {} as Record<string, number>
                    )
                  )
                    .sort(([, a], [, b]) => b - a)
                    .slice(0, 5)
                    .map(([category, count]) => (
                      <div key={category} className="flex items-center justify-between">
                        <span className="text-slate-700">{category}</span>
                        <div className="flex items-center gap-2">
                          <div className="w-32 h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-500"
                              style={{ width: `${(count / stats.totalMedicines) * 100}%` }}
                            />
                          </div>
                          <span className="text-sm font-semibold text-slate-900 w-8 text-right">
                            {count}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              </Card>

              {/* Top Manufacturers */}
              <Card className="p-6">
                <h2 className="text-lg font-semibold text-slate-900 mb-4">Top Manufacturers</h2>
                <div className="space-y-3">
                  {Object.entries(
                    medicines.reduce(
                      (acc, m) => {
                        const mfg = m.manufacturer || 'Unknown';
                        acc[mfg] = (acc[mfg] || 0) + 1;
                        return acc;
                      },
                      {} as Record<string, number>
                    )
                  )
                    .sort(([, a], [, b]) => b - a)
                    .slice(0, 5)
                    .map(([manufacturer, count]) => (
                      <div key={manufacturer} className="flex items-center justify-between">
                        <span className="text-slate-700 truncate">{manufacturer}</span>
                        <div className="flex items-center gap-2">
                          <div className="w-32 h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-green-500"
                              style={{ width: `${(count / stats.totalMedicines) * 100}%` }}
                            />
                          </div>
                          <span className="text-sm font-semibold text-slate-900 w-8 text-right">
                            {count}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              </Card>
            </div>

            {/* Recent Activity (Placeholder) */}
            <Card className="p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4">Recent Activity</h2>
              <div className="text-center py-8 text-slate-600">
                <p>No recent scans yet. Start scanning medicines to see activity here.</p>
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
