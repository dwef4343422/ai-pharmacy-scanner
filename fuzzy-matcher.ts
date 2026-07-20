import Fuse from 'fuse.js';
import { getAllMedicines, type Medicine } from './db';

/**
 * Fuzzy Search Matcher: Uses Fuse.js to match OCR-extracted text against medicine database
 * Provides confidence scoring and handles multiple matches
 */

let medicineCache: Medicine[] = [];
let fuseIndex: Fuse<Medicine> | null = null;

/**
 * Initialize the fuzzy search index with all medicines from database
 */
export async function initializeFuzzyMatcher(): Promise<void> {
  try {
    medicineCache = await getAllMedicines();

    // Create Fuse index with optimized search options
    fuseIndex = new Fuse(medicineCache, {
      keys: [
        { name: 'name', weight: 0.8 }, // Medicine name is most important
        { name: 'genericName', weight: 0.7 },
        { name: 'dosage', weight: 0.5 },
        { name: 'manufacturer', weight: 0.3 },
      ],
      threshold: 0.4, // Allow 40% mismatch (fuzzy matching)
      includeScore: true,
      minMatchCharLength: 3,
    });

    console.log(`[Fuzzy Matcher] Initialized with ${medicineCache.length} medicines`);
  } catch (error) {
    console.error('[Fuzzy Matcher] Failed to initialize:', error);
    throw error;
  }
}

/**
 * Search for medicines matching the given query
 * Returns matches sorted by relevance with confidence scores
 */
export function searchMedicines(
  query: string,
  limit: number = 5
): Array<{
  medicine: Medicine;
  confidence: number;
  matchType: 'exact' | 'fuzzy';
}> {
  if (!fuseIndex) {
    console.warn('[Fuzzy Matcher] Index not initialized');
    return [];
  }

  if (!query || query.trim().length === 0) {
    return [];
  }

  const results = fuseIndex.search(query, { limit });

  return results.map((result: any) => {
    // Calculate confidence (Fuse returns score 0-1, where 0 is perfect match)
    const fuseScore = result.score || 0;
    const confidence = Math.max(0, 1 - fuseScore);

    // Determine match type
    const matchType = confidence > 0.9 ? 'exact' : 'fuzzy';

    return {
      medicine: result.item,
      confidence,
      matchType,
    };
  });
}

/**
 * Find best match for OCR-extracted medicine name
 * Returns the top match with confidence threshold
 */
export function findBestMatch(
  medicineName: string,
  dosage?: string | null,
  confidenceThreshold: number = 0.6
): {
  medicine: Medicine | null;
  confidence: number;
  isAboveThreshold: boolean;
} {
  // Build search query
  let query = medicineName;
  if (dosage) {
    query += ` ${dosage}`;
  }

  const matches = searchMedicines(query, 1);

  if (matches.length === 0) {
    return {
      medicine: null,
      confidence: 0,
      isAboveThreshold: false,
    };
  }

  const topMatch = matches[0];
  const isAboveThreshold = topMatch.confidence >= confidenceThreshold;

  return {
    medicine: topMatch.medicine,
    confidence: topMatch.confidence,
    isAboveThreshold,
  };
}

/**
 * Get top N matches for a medicine name
 * Useful for showing user alternatives when confidence is low
 */
export function getTopMatches(
  medicineName: string,
  limit: number = 5
): Array<{
  medicine: Medicine;
  confidence: number;
}> {
  const matches = searchMedicines(medicineName, limit);
  return matches.map((m) => ({
    medicine: m.medicine,
    confidence: m.confidence,
  }));
}

/**
 * Batch search for multiple medicine names
 * Returns results grouped by input query
 */
export function batchSearchMedicines(
  queries: string[]
): Map<string, Array<{ medicine: Medicine; confidence: number }>> {
  const results = new Map<string, Array<{ medicine: Medicine; confidence: number }>>();

  for (const query of queries) {
    const matches = searchMedicines(query, 5);
    results.set(query, matches.map((m) => ({ medicine: m.medicine, confidence: m.confidence })));
  }

  return results;
}

/**
 * Refresh the fuzzy matcher index (call after adding new medicines)
 */
export async function refreshFuzzyMatcher(): Promise<void> {
  console.log('[Fuzzy Matcher] Refreshing index...');
  await initializeFuzzyMatcher();
}

/**
 * Get cache of all medicines
 */
export function getMedicineCache(): Medicine[] {
  return medicineCache;
}

/**
 * Search by barcode (exact match)
 */
export function searchByBarcode(barcode: string): Medicine | null {
  const match = medicineCache.find((m) => m.barcode === barcode);
  return match || null;
}

/**
 * Search by category
 */
export function searchByCategory(category: string): Medicine[] {
  return medicineCache.filter((m) => m.category?.toLowerCase() === category.toLowerCase());
}
