import { useState, useEffect } from 'react';
import { X, Check, AlertCircle, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from '@/components/ui/drawer';
import { trpc } from '@/lib/trpc';
import { toast } from 'sonner';

export interface ReviewItem {
  id: string;
  medicineName: string;
  dosage: string | null;
  ocrConfidence: number;
  matchConfidence: number;
  detectedMedicineId?: number;
  frameBase64?: string;
}

interface ReviewDrawerProps {
  isOpen: boolean;
  item: ReviewItem | null;
  onClose: () => void;
  onConfirm: (medicineId: number, quantity: number) => void;
  onReject: () => void;
}

export function ReviewDrawer({ isOpen, item, onClose, onConfirm, onReject }: ReviewDrawerProps) {
  const [quantity, setQuantity] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMedicineId, setSelectedMedicineId] = useState<number | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  // Search medicines
  const searchMedicinesQuery = trpc.medicine.getTopMatches.useQuery(
    { medicineName: searchQuery, limit: 5 },
    { enabled: searchQuery.length > 0 && isSearching }
  );

  useEffect(() => {
    if (item?.detectedMedicineId) {
      setSelectedMedicineId(item.detectedMedicineId);
    } else {
      setSelectedMedicineId(null);
    }
    setQuantity(1);
    setSearchQuery('');
  }, [item]);

  const handleConfirm = () => {
    if (!selectedMedicineId) {
      toast.error('Please select a medicine');
      return;
    }

    onConfirm(selectedMedicineId, quantity);
    onClose();
  };

  const handleReject = () => {
    onReject();
    onClose();
  };

  if (!item) return null;

  const confidenceColor = item.matchConfidence > 0.7 ? 'text-green-600' : 'text-amber-600';

  return (
    <Drawer open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="max-h-[90vh]">
        <DrawerHeader>
          <DrawerTitle>Review Medicine Detection</DrawerTitle>
          <DrawerDescription>Confirm, correct, or reject the detected medicine</DrawerDescription>
        </DrawerHeader>

        <div className="overflow-y-auto flex-1 px-4 pb-6">
          {/* Detected Medicine Card */}
          <Card className="mb-6 p-4 border-l-4 border-l-blue-500 bg-blue-50">
            <div className="space-y-3">
              <div>
                <p className="text-sm text-slate-600 mb-1">Detected Medicine</p>
                <h3 className="text-lg font-semibold text-slate-900">{item.medicineName}</h3>
              </div>

              {item.dosage && (
                <div>
                  <p className="text-sm text-slate-600">Dosage: {item.dosage}</p>
                </div>
              )}

              {/* Confidence Indicators */}
              <div className="space-y-2">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-slate-600">OCR Confidence</span>
                    <span className="text-xs font-semibold text-slate-900">
                      {Math.round(item.ocrConfidence * 100)}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500"
                      style={{ width: `${item.ocrConfidence * 100}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-slate-600">Match Confidence</span>
                    <span className={`text-xs font-semibold ${confidenceColor}`}>
                      {Math.round(item.matchConfidence * 100)}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${item.matchConfidence > 0.7 ? 'bg-green-500' : 'bg-amber-500'}`}
                      style={{ width: `${item.matchConfidence * 100}%` }}
                    />
                  </div>
                </div>
              </div>

              {item.matchConfidence < 0.7 && (
                <div className="flex items-start gap-2 p-3 bg-amber-50 rounded-lg border border-amber-200">
                  <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  <p className="text-sm text-amber-800">
                    Low confidence match. Please verify or select the correct medicine below.
                  </p>
                </div>
              )}
            </div>
          </Card>

          {/* Search for Correct Medicine */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-slate-900 mb-2">
              {item.matchConfidence < 0.7 ? 'Select Correct Medicine' : 'Confirm or Change Medicine'}
            </label>

            <div className="relative mb-3">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                type="text"
                placeholder="Search medicine by name..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearching(true);
                }}
                className="pl-10"
              />
            </div>

            {/* Search Results */}
            {isSearching && searchQuery && (
              <div className="space-y-2 mb-4">
                {searchMedicinesQuery.isLoading && (
                  <p className="text-sm text-slate-600 text-center py-2">Searching...</p>
                )}

                {searchMedicinesQuery.data && searchMedicinesQuery.data.length > 0 ? (
                  searchMedicinesQuery.data.map((result) => (
                    <button
                      key={result.medicine.id}
                      onClick={() => {
                        setSelectedMedicineId(result.medicine.id);
                        setIsSearching(false);
                        setSearchQuery('');
                      }}
                      className={`w-full text-left p-3 rounded-lg border-2 transition-colors ${
                        selectedMedicineId === result.medicine.id
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-medium text-slate-900">{result.medicine.name}</p>
                          {result.medicine.genericName && (
                            <p className="text-xs text-slate-600">{result.medicine.genericName}</p>
                          )}
                          {result.medicine.dosage && (
                            <p className="text-xs text-slate-600">{result.medicine.dosage}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-semibold text-slate-900">
                            {Math.round(result.confidence * 100)}%
                          </p>
                        </div>
                      </div>
                    </button>
                  ))
                ) : searchQuery && !searchMedicinesQuery.isLoading ? (
                  <p className="text-sm text-slate-600 text-center py-2">No medicines found</p>
                ) : null}
              </div>
            )}

            {/* Selected Medicine Display */}
            {selectedMedicineId && !isSearching && (
              <Card className="p-3 bg-green-50 border-green-200">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-green-600" />
                  <p className="text-sm font-medium text-green-900">Medicine selected</p>
                </div>
              </Card>
            )}
          </div>

          {/* Quantity Input */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-slate-900 mb-2">Quantity</label>
            <Input
              type="number"
              min="1"
              max="999"
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-full"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button
              onClick={handleConfirm}
              disabled={!selectedMedicineId}
              className="flex-1 bg-green-600 hover:bg-green-700 text-white"
            >
              <Check className="w-4 h-4 mr-2" />
              Confirm
            </Button>

            <Button
              onClick={handleReject}
              variant="outline"
              className="flex-1"
            >
              <X className="w-4 h-4 mr-2" />
              Reject
            </Button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
