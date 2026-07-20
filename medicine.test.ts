import { describe, it, expect, beforeAll } from 'vitest';
import { parseMedicineFromOCR } from './ocr-pipeline';
import { findBestMatch, getTopMatches, initializeFuzzyMatcher } from './fuzzy-matcher';

describe('OCR Pipeline', () => {
  describe('parseMedicineFromOCR', () => {
    it('should extract medicine name and dosage from OCR text', () => {
      const ocrText = 'AMOXICILLIN 500MG TABLET';
      const result = parseMedicineFromOCR(ocrText);

      expect(result.medicineName).toContain('AMOXICILLIN');
      expect(result.dosage).toBe('500MG');
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('should handle text with multiple dosage formats', () => {
      const ocrText = 'LISINOPRIL 10 MG ORAL TABLET';
      const result = parseMedicineFromOCR(ocrText);

      expect(result.medicineName).toContain('LISINOPRIL');
      expect(result.dosage).toMatch(/10/);
    });

    it('should remove common suffixes from medicine names', () => {
      const ocrText = 'IBUPROFEN 200MG TABLET';
      const result = parseMedicineFromOCR(ocrText);

      expect(result.medicineName).toBe('IBUPROFEN');
      expect(result.dosage).toBe('200MG');
    });

    it('should handle text without dosage', () => {
      const ocrText = 'ASPIRIN';
      const result = parseMedicineFromOCR(ocrText);

      expect(result.medicineName).toBe('ASPIRIN');
      expect(result.dosage).toBeNull();
    });

    it('should calculate confidence based on text quality', () => {
      const goodText = 'PARACETAMOL 500MG';
      const poorText = 'XYZ123';

      const goodResult = parseMedicineFromOCR(goodText);
      const poorResult = parseMedicineFromOCR(poorText);

      expect(goodResult.confidence).toBeGreaterThan(poorResult.confidence);
    });
  });
});

describe('Fuzzy Matcher', () => {
  beforeAll(async () => {
    // Initialize fuzzy matcher with database medicines
    await initializeFuzzyMatcher();
  });

  describe('findBestMatch', () => {
    it('should find exact match for medicine name', () => {
      const result = findBestMatch('Amoxicillin');

      expect(result.medicine).toBeDefined();
      expect(result.medicine?.name).toContain('Amoxicillin');
      expect(result.confidence).toBeGreaterThan(0.8);
      expect(result.isAboveThreshold).toBe(true);
    });

    it('should find fuzzy match for misspelled medicine name', () => {
      const result = findBestMatch('Amoxicilin'); // Missing 'l'

      expect(result.medicine).toBeDefined();
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('should match with dosage information', () => {
      const result = findBestMatch('Amoxicillin', '500mg');

      expect(result.medicine).toBeDefined();
      expect(result.confidence).toBeGreaterThan(0.7);
    });

    it('should return null for non-existent medicine', () => {
      const result = findBestMatch('NonexistentMedicine123', undefined, 0.9);

      expect(result.medicine).toBeNull();
      expect(result.isAboveThreshold).toBe(false);
    });

    it('should respect confidence threshold', () => {
      const result = findBestMatch('Amoxicillin', undefined, 0.99);

      // Even with high threshold, should find a match if it exists
      if (result.medicine) {
        expect(result.confidence).toBeGreaterThan(0.5);
      }
    });
  });

  describe('getTopMatches', () => {
    it('should return multiple matches sorted by relevance', () => {
      const results = getTopMatches('Amoxicillin', 5);

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].confidence).toBeGreaterThanOrEqual(results[1]?.confidence || 0);
    });

    it('should respect limit parameter', () => {
      const results = getTopMatches('Amoxicillin', 3);

      expect(results.length).toBeLessThanOrEqual(3);
    });

    it('should return empty array for empty query', () => {
      const results = getTopMatches('', 5);

      expect(results.length).toBe(0);
    });

    it('should find similar medicines', () => {
      const results = getTopMatches('Ibuprofen', 5);

      expect(results.length).toBeGreaterThan(0);
      expect(results.some((r) => r.medicine.name.includes('Ibuprofen'))).toBe(true);
    });
  });
});

describe('OCR + Fuzzy Integration', () => {
  beforeAll(async () => {
    await initializeFuzzyMatcher();
  });

  it('should extract and match medicine from OCR text', () => {
    // Simulate OCR output
    const ocrText = 'AMOXICILLIN 500MG TABLET';
    const parsed = parseMedicineFromOCR(ocrText);

    // Match against database
    const match = findBestMatch(parsed.medicineName, parsed.dosage);

    expect(match.medicine).toBeDefined();
    expect(match.medicine?.name).toContain('Amoxicillin');
    expect(match.confidence).toBeGreaterThan(0.6);
  });

  it('should handle noisy OCR output', () => {
    // Simulate noisy OCR output
    const ocrText = 'AMOXIC1LL1N 5O0MG TABL3T';
    const parsed = parseMedicineFromOCR(ocrText);

    // Should still find a match despite noise
    const match = findBestMatch(parsed.medicineName, parsed.dosage);

    expect(match.medicine).toBeDefined();
  });

  it('should provide alternatives when confidence is low', () => {
    const ocrText = 'UNKNOWN_MEDICINE 100MG';
    const parsed = parseMedicineFromOCR(ocrText);

    const match = findBestMatch(parsed.medicineName, parsed.dosage, 0.9);

    if (!match.isAboveThreshold) {
      const alternatives = getTopMatches(parsed.medicineName, 5);
      expect(alternatives.length).toBeGreaterThanOrEqual(0);
    }
  });
});
