import mysql from "mysql2/promise";
import { ENV } from "./_core/env";

/**
 * Pharmacy-specific database operations using raw MySQL connections.
 * Handles medicines, scans, inventory, and datasets.
 */

let _connection: mysql.Connection | null = null;

async function getConnection(): Promise<mysql.Connection> {
  if (!_connection) {
    _connection = await mysql.createConnection(ENV.databaseUrl);
  }
  return _connection;
}

// ============ MEDICINES ============

export async function getMedicineByName(name: string) {
  try {
    const conn = await getConnection();
    const [rows] = await conn.execute(
      `SELECT * FROM medicines WHERE name LIKE ? LIMIT 1`,
      [`%${name}%`]
    );
    return (rows as unknown[])[0] ?? null;
  } catch (error) {
    console.error("Error getting medicine by name:", error);
    return null;
  }
}

export async function getMedicineById(id: number) {
  try {
    const conn = await getConnection();
    const [rows] = await conn.execute(
      `SELECT * FROM medicines WHERE id = ? LIMIT 1`,
      [id]
    );
    return (rows as unknown[])[0] ?? null;
  } catch (error) {
    console.error("Error getting medicine by id:", error);
    return null;
  }
}

export async function listMedicines(limit = 1000) {
  try {
    const conn = await getConnection();
    const [rows] = await conn.execute(
      `SELECT * FROM medicines LIMIT ?`,
      [limit]
    );
    return rows as unknown[];
  } catch (error) {
    console.error("Error listing medicines:", error);
    return [];
  }
}

export async function searchMedicines(query: string, limit = 50) {
  try {
    const conn = await getConnection();
    const searchTerm = `%${query}%`;
    const [rows] = await conn.execute(
      `SELECT * FROM medicines 
       WHERE name LIKE ? OR manufacturer LIKE ? OR activeIngredient LIKE ?
       LIMIT ?`,
      [searchTerm, searchTerm, searchTerm, limit]
    );
    return rows as unknown[];
  } catch (error) {
    console.error("Error searching medicines:", error);
    return [];
  }
}

export async function createMedicine(data: {
  name: string;
  manufacturer?: string;
  activeIngredient?: string;
  strength?: string;
  dosageForm?: string;
  barcode?: string;
  packaging?: Record<string, unknown>;
}) {
  try {
    const conn = await getConnection();
    await conn.execute(
      `INSERT INTO medicines (name, manufacturer, activeIngredient, strength, dosageForm, barcode, packaging)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        data.name,
        data.manufacturer || null,
        data.activeIngredient || null,
        data.strength || null,
        data.dosageForm || null,
        data.barcode || null,
        data.packaging ? JSON.stringify(data.packaging) : null,
      ]
    );
  } catch (error) {
    console.error("Error creating medicine:", error);
    throw error;
  }
}

// ============ SCANS ============

export async function createScan(data: {
  userId: number;
  medicineId?: number;
  detectedName?: string;
  confidence?: number;
  rawFrame?: Buffer;
  boundingBox?: Record<string, unknown>;
  ocrText?: string;
  geminiUsed?: boolean;
  correctedName?: string;
  correctedManufacturer?: string;
  quantity?: number;
  location?: string;
  sessionId?: string;
}) {
  try {
    const conn = await getConnection();
    await conn.execute(
      `INSERT INTO scans (userId, medicineId, detectedName, confidence, rawFrame, boundingBox, ocrText, geminiUsed, correctedName, correctedManufacturer, quantity, location, sessionId)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.userId,
        data.medicineId || null,
        data.detectedName || null,
        data.confidence || null,
        data.rawFrame || null,
        data.boundingBox ? JSON.stringify(data.boundingBox) : null,
        data.ocrText || null,
        data.geminiUsed || false,
        data.correctedName || null,
        data.correctedManufacturer || null,
        data.quantity || 1,
        data.location || null,
        data.sessionId || null,
      ]
    );
  } catch (error) {
    console.error("Error creating scan:", error);
    throw error;
  }
}

export async function getScanById(id: number) {
  try {
    const conn = await getConnection();
    const [rows] = await conn.execute(
      `SELECT * FROM scans WHERE id = ? LIMIT 1`,
      [id]
    );
    return (rows as unknown[])[0] ?? null;
  } catch (error) {
    console.error("Error getting scan by id:", error);
    return null;
  }
}

export async function listScans(userId: number, limit = 100, offset = 0) {
  try {
    const conn = await getConnection();
    const [rows] = await conn.execute(
      `SELECT * FROM scans WHERE userId = ? ORDER BY createdAt DESC LIMIT ? OFFSET ?`,
      [userId, limit, offset]
    );
    return rows as unknown[];
  } catch (error) {
    console.error("Error listing scans:", error);
    return [];
  }
}

export async function listScansBySession(sessionId: string) {
  try {
    const conn = await getConnection();
    const [rows] = await conn.execute(
      `SELECT * FROM scans WHERE sessionId = ? ORDER BY createdAt ASC`,
      [sessionId]
    );
    return rows as unknown[];
  } catch (error) {
    console.error("Error listing scans by session:", error);
    return [];
  }
}

// ============ INVENTORY ============

export async function getInventoryItem(medicineId: number, userId: number) {
  try {
    const conn = await getConnection();
    const [rows] = await conn.execute(
      `SELECT * FROM inventory_items WHERE medicineId = ? AND userId = ? LIMIT 1`,
      [medicineId, userId]
    );
    return (rows as unknown[])[0] ?? null;
  } catch (error) {
    console.error("Error getting inventory item:", error);
    return null;
  }
}

export async function listInventory(userId: number) {
  try {
    const conn = await getConnection();
    const [rows] = await conn.execute(
      `SELECT i.*, m.name, m.manufacturer, m.activeIngredient, m.strength
       FROM inventory_items i
       JOIN medicines m ON i.medicineId = m.id
       WHERE i.userId = ?
       ORDER BY m.name ASC`,
      [userId]
    );
    return rows as unknown[];
  } catch (error) {
    console.error("Error listing inventory:", error);
    return [];
  }
}

export async function updateInventoryQuantity(
  medicineId: number,
  userId: number,
  quantity: number,
  location?: string
) {
  try {
    const conn = await getConnection();
    const existing = await getInventoryItem(medicineId, userId);

    if (existing) {
      await conn.execute(
        `UPDATE inventory_items SET quantity = ?, location = ? WHERE medicineId = ? AND userId = ?`,
        [quantity, location || null, medicineId, userId]
      );
    } else {
      await conn.execute(
        `INSERT INTO inventory_items (medicineId, userId, quantity, location) VALUES (?, ?, ?, ?)`,
        [medicineId, userId, quantity, location || null]
      );
    }
  } catch (error) {
    console.error("Error updating inventory quantity:", error);
    throw error;
  }
}

export async function incrementInventoryQuantity(
  medicineId: number,
  userId: number,
  amount: number = 1
) {
  try {
    const existing = await getInventoryItem(medicineId, userId);

    if (existing) {
      const newQuantity = ((existing as Record<string, unknown>).quantity as number || 0) + amount;
      await updateInventoryQuantity(medicineId, userId, newQuantity);
    } else {
      await updateInventoryQuantity(medicineId, userId, amount);
    }
  } catch (error) {
    console.error("Error incrementing inventory quantity:", error);
    throw error;
  }
}

// ============ DATASETS ============

export async function createDatasetEntry(data: {
  userId: number;
  scanId?: number;
  imageUrl: string;
  label: string;
  confidence?: number;
}) {
  try {
    const conn = await getConnection();
    await conn.execute(
      `INSERT INTO datasets (userId, scanId, imageUrl, label, confidence) VALUES (?, ?, ?, ?, ?)`,
      [
        data.userId,
        data.scanId || null,
        data.imageUrl,
        data.label,
        data.confidence || null,
      ]
    );
  } catch (error) {
    console.error("Error creating dataset entry:", error);
    throw error;
  }
}

export async function listDatasets(userId: number, limit = 1000) {
  try {
    const conn = await getConnection();
    const [rows] = await conn.execute(
      `SELECT * FROM datasets WHERE userId = ? ORDER BY createdAt DESC LIMIT ?`,
      [userId, limit]
    );
    return rows as unknown[];
  } catch (error) {
    console.error("Error listing datasets:", error);
    return [];
  }
}

export async function getDatasetStats(userId: number) {
  try {
    const conn = await getConnection();
    const [rows] = await conn.execute(
      `SELECT COUNT(*) as total, COUNT(CASE WHEN exportedAt IS NOT NULL THEN 1 END) as exported FROM datasets WHERE userId = ?`,
      [userId]
    );

    const row = (rows as unknown[])[0] as Record<string, unknown>;
    return {
      total: (row?.total as number) || 0,
      exported: (row?.exported as number) || 0,
    };
  } catch (error) {
    console.error("Error getting dataset stats:", error);
    return { total: 0, exported: 0 };
  }
}

export async function markDatasetExported(datasetIds: number[]) {
  if (datasetIds.length === 0) return;

  try {
    const conn = await getConnection();
    const placeholders = datasetIds.map(() => "?").join(",");
    await conn.execute(
      `UPDATE datasets SET exportedAt = NOW() WHERE id IN (${placeholders})`,
      datasetIds
    );
  } catch (error) {
    console.error("Error marking datasets as exported:", error);
    throw error;
  }
}
