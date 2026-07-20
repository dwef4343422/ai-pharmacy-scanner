import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, medicines, inventory, scans, scanItems, inventoryHistory, activeLearningDataset, type Medicine, type Inventory, type Scan, type ScanItem } from "../drizzle/schema";

// Export types for use in other modules
export type { Medicine, Inventory, Scan, ScanItem };
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// --- Medicine Queries ---
export async function getAllMedicines(): Promise<Medicine[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(medicines);
}

export async function getMedicineById(id: number): Promise<Medicine | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(medicines).where(eq(medicines.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function searchMedicines(query: string): Promise<Medicine[]> {
  const db = await getDb();
  if (!db) return [];
  // Simple LIKE search; Fuse.js will handle fuzzy matching on the client
  return db.select().from(medicines).where(
    sql`${medicines.name} LIKE ${`%${query}%`} OR ${medicines.genericName} LIKE ${`%${query}%`}`
  );
}

// --- Inventory Queries ---
export async function getInventoryByMedicineId(medicineId: number): Promise<Inventory[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(inventory).where(eq(inventory.medicineId, medicineId));
}

export async function getAllInventory(): Promise<Inventory[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(inventory);
}

export async function updateInventoryQuantity(
  inventoryId: number,
  newQuantity: number,
  userId: number,
  changeReason: string
): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;

  const inv = await db.select().from(inventory).where(eq(inventory.id, inventoryId)).limit(1);
  if (inv.length === 0) return false;

  const oldQuantity = inv[0].quantity;

  // Update inventory
  await db.update(inventory).set({ quantity: newQuantity, lastUpdatedBy: userId }).where(eq(inventory.id, inventoryId));

  // Record history
  await db.insert(inventoryHistory).values({
    inventoryId,
    userId,
    oldQuantity,
    newQuantity,
    changeReason,
  });

  return true;
}

export async function createOrUpdateInventory(medicineId: number, quantity: number, userId: number): Promise<number | null> {
  const db = await getDb();
  if (!db) return null;

  const existing = await db.select().from(inventory).where(eq(inventory.medicineId, medicineId)).limit(1);

  if (existing.length > 0) {
    const inventoryId = existing[0].id;
    await updateInventoryQuantity(inventoryId, quantity, userId, 'scan');
    return inventoryId;
  } else {
    const result = await db.insert(inventory).values({ medicineId, quantity, lastUpdatedBy: userId });
    return result[0].insertId;
  }
}

// --- Scan Queries ---
export async function createScan(userId: number, scanType: string = 'audit'): Promise<number | null> {
  const db = await getDb();
  if (!db) return null;

  const result = await db.insert(scans).values({ userId, scanType });
  return result[0].insertId;
}

export async function getScanById(scanId: number): Promise<Scan | undefined> {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(scans).where(eq(scans.id, scanId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getScanItems(scanId: number): Promise<ScanItem[]> {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(scanItems).where(eq(scanItems.scanId, scanId));
}

export async function createScanItem(data: {
  scanId: number;
  medicineId?: number | null;
  quantity: number;
  ocrText?: string | null;
  ocrConfidence?: number | null;
  fuzzyMatchConfidence?: number | null;
  geminiConfidence?: number | null;
  identificationMethod: string;
  frameUrl?: string | null;
}): Promise<number | null> {
  const db = await getDb();
  if (!db) return null;

  const insertData: any = {
    scanId: data.scanId,
    quantity: data.quantity,
    identificationMethod: data.identificationMethod,
    status: 'pending',
  };

  if (data.medicineId) insertData.medicineId = data.medicineId;
  if (data.ocrText) insertData.ocrText = data.ocrText;
  if (data.ocrConfidence !== undefined && data.ocrConfidence !== null) {
    insertData.ocrConfidence = parseFloat(data.ocrConfidence.toFixed(2));
  }
  if (data.fuzzyMatchConfidence !== undefined && data.fuzzyMatchConfidence !== null) {
    insertData.fuzzyMatchConfidence = parseFloat(data.fuzzyMatchConfidence.toFixed(2));
  }
  if (data.geminiConfidence !== undefined && data.geminiConfidence !== null) {
    insertData.geminiConfidence = parseFloat(data.geminiConfidence.toFixed(2));
  }
  if (data.frameUrl) insertData.frameUrl = data.frameUrl;

  const result = await db.insert(scanItems).values(insertData);

  return result[0].insertId;
}

export async function updateScanItemStatus(
  scanItemId: number,
  status: string,
  medicineId?: number | null
): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;

  const updateData: any = { status };
  if (medicineId !== undefined) {
    updateData.medicineId = medicineId;
  }

  await db.update(scanItems).set(updateData).where(eq(scanItems.id, scanItemId));
  return true;
}

export async function completeScan(scanId: number): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;

  await db.update(scans).set({ status: 'committed', completedAt: new Date() }).where(eq(scans.id, scanId));
  return true;
}

export async function getRecentScans(userId: number, limit: number = 10): Promise<Scan[]> {
  const db = await getDb();
  if (!db) return [];

  return db.select().from(scans)
    .where(eq(scans.userId, userId))
    .orderBy(sql`${scans.createdAt} DESC`)
    .limit(limit);
}

// --- Active Learning Dataset ---
export async function recordActiveLearning(data: {
  medicineId: number;
  frameUrl: string;
  ocrText?: string | null;
  userCorrection?: string | null;
  isUserCorrected: boolean;
}): Promise<number | null> {
  const db = await getDb();
  if (!db) return null;

  const result = await db.insert(activeLearningDataset).values(data);
  return result[0].insertId;
}

export async function getActiveLearningDataset(medicineId?: number): Promise<any[]> {
  const db = await getDb();
  if (!db) return [];

  if (medicineId) {
    return db.select().from(activeLearningDataset).where(eq(activeLearningDataset.medicineId, medicineId));
  }

  return db.select().from(activeLearningDataset);
}

// --- Inventory Statistics ---
export async function getInventoryStats(): Promise<{
  totalMedicines: number;
  totalQuantity: number;
  lowStockCount: number;
}> {
  const db = await getDb();
  if (!db) return { totalMedicines: 0, totalQuantity: 0, lowStockCount: 0 };

  const allInventory = await db.select().from(inventory);
  const totalMedicines = allInventory.length;
  const totalQuantity = allInventory.reduce((sum, inv) => sum + inv.quantity, 0);
  const lowStockCount = allInventory.filter(inv => inv.quantity < 10).length;

  return { totalMedicines, totalQuantity, lowStockCount };
}

export async function getLowStockItems(threshold: number = 10): Promise<(Inventory & { medicine: Medicine | null })[]> {
  const db = await getDb();
  if (!db) return [];

  const lowStock = await db.select().from(inventory).where(sql`${inventory.quantity} < ${threshold}`);

  const result = await Promise.all(
    lowStock.map(async (inv) => ({
      ...inv,
      medicine: (await getMedicineById(inv.medicineId)) || null,
    }))
  );

  return result as (Inventory & { medicine: Medicine | null })[];
}

// TODO: add additional feature queries as needed
