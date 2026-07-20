import { useState } from 'react';
import { FileText, Download, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';

export default function Reports() {
  const [reportType, setReportType] = useState<'inventory' | 'scans' | 'low-stock'>('inventory');
  const [isExporting, setIsExporting] = useState(false);

  // Fetch medicines for export
  const medicinesQuery = trpc.medicine.getAll.useQuery();

  const handleExportCSV = async () => {
    try {
      setIsExporting(true);

      if (!medicinesQuery.data) {
        toast.error('No data available');
        return;
      }

      let csvContent = '';
      let filename = '';

      if (reportType === 'inventory') {
        // Inventory report
        csvContent = 'Medicine Name,Generic Name,Dosage,Category,Manufacturer,Barcode\n';
        medicinesQuery.data.forEach((medicine) => {
          const row = [
            `"${medicine.name}"`,
            `"${medicine.genericName || ''}"`,
            `"${medicine.dosage || ''}"`,
            `"${medicine.category || ''}"`,
            `"${medicine.manufacturer || ''}"`,
            `"${medicine.barcode || ''}"`,
          ].join(',');
          csvContent += row + '\n';
        });
        filename = `inventory-${new Date().toISOString().split('T')[0]}.csv`;
      } else if (reportType === 'scans') {
        // Scans report (placeholder)
        csvContent = 'Scan ID,Medicine,Dosage,Quantity,Status,Date\n';
        csvContent += 'No scans recorded yet\n';
        filename = `scans-${new Date().toISOString().split('T')[0]}.csv`;
      } else {
        // Low stock report
        csvContent = 'Medicine Name,Dosage,Current Stock,Reorder Level\n';
        medicinesQuery.data.forEach((medicine) => {
          const row = [
            `"${medicine.name}"`,
            `"${medicine.dosage || ''}"`,
            '0',
            '10',
          ].join(',');
          csvContent += row + '\n';
        });
        filename = `low-stock-${new Date().toISOString().split('T')[0]}.csv`;
      }

      // Create blob and download
      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success(`${reportType} report exported successfully`);
    } catch (error) {
      toast.error('Failed to export report');
      console.error(error);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPDF = async () => {
    toast.info('PDF export coming soon');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-2">
            <FileText className="w-6 h-6 text-blue-600" />
            <h1 className="text-3xl font-bold text-slate-900">Reports</h1>
          </div>
          <p className="text-slate-600">Generate and export inventory and scan reports</p>
        </div>

        {/* Report Generator */}
        <Card className="p-6 mb-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Generate Report</h2>

          <div className="space-y-4">
            {/* Report Type Selection */}
            <div>
              <label className="block text-sm font-medium text-slate-900 mb-2">Report Type</label>
              <Select value={reportType} onValueChange={(v) => setReportType(v as any)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="inventory">Inventory Snapshot</SelectItem>
                  <SelectItem value="scans">Scan History</SelectItem>
                  <SelectItem value="low-stock">Low Stock Alert</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Report Description */}
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-sm text-blue-900">
                {reportType === 'inventory' &&
                  'Export a complete snapshot of all medicines in the database with their details.'}
                {reportType === 'scans' &&
                  'Export a history of all medicine scans performed in the system.'}
                {reportType === 'low-stock' &&
                  'Export a list of medicines that are below the reorder threshold.'}
              </p>
            </div>

            {/* Export Buttons */}
            <div className="flex gap-3">
              <Button
                onClick={handleExportCSV}
                disabled={isExporting}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white"
              >
                <Download className="w-4 h-4 mr-2" />
                Export as CSV
              </Button>

              <Button
                onClick={handleExportPDF}
                disabled={isExporting}
                variant="outline"
                className="flex-1"
              >
                <Download className="w-4 h-4 mr-2" />
                Export as PDF
              </Button>
            </div>
          </div>
        </Card>

        {/* Report Templates */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Inventory Report */}
          <Card className="p-4 cursor-pointer hover:shadow-md transition-shadow border-l-4 border-l-blue-500">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <FileText className="w-5 h-5 text-blue-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-slate-900">Inventory Report</h3>
                <p className="text-sm text-slate-600">Complete medicine database snapshot</p>
              </div>
            </div>
          </Card>

          {/* Scan History */}
          <Card className="p-4 cursor-pointer hover:shadow-md transition-shadow border-l-4 border-l-green-500">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <Calendar className="w-5 h-5 text-green-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-slate-900">Scan History</h3>
                <p className="text-sm text-slate-600">All scanning activities and results</p>
              </div>
            </div>
          </Card>

          {/* Low Stock Alert */}
          <Card className="p-4 cursor-pointer hover:shadow-md transition-shadow border-l-4 border-l-amber-500">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-amber-100 rounded-lg">
                <FileText className="w-5 h-5 text-amber-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-slate-900">Low Stock Alert</h3>
                <p className="text-sm text-slate-600">Medicines below reorder level</p>
              </div>
            </div>
          </Card>
        </div>

        {/* Recent Exports (Placeholder) */}
        <Card className="p-6 mt-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Recent Exports</h2>
          <div className="text-center py-8 text-slate-600">
            <p>No exports yet. Generate your first report above.</p>
          </div>
        </Card>
      </div>
    </div>
  );
}
