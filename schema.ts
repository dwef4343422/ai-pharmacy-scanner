import { 
  pgTable, 
  uuid, 
  varchar, 
  text, 
  timestamp, 
  integer, 
  boolean, 
  jsonb,
  real,
  index,
  uniqueIndex
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// --- Users ---
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull(),
  role: varchar('role', { length: 50 }).notNull().default('pharmacist'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// --- Companies ---
export const companies = pgTable('companies', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 255 }).notNull().unique(),
  erpId: varchar('erp_id', { length: 100 }), // Future ERP integration
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  nameIdx: index('company_name_idx').on(table.name),
  erpIdIdx: index('company_erp_id_idx').on(table.erpId),
}));

// --- Medicines ---
export const medicines = pgTable('medicines', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  companyId: uuid('company_id').references(() => companies.id),
  barcode: varchar('barcode', { length: 100 }),
  erpId: varchar('erp_id', { length: 100 }), // Future ERP integration
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  nameIdx: index('medicine_name_idx').on(table.name),
  barcodeIdx: index('medicine_barcode_idx').on(table.barcode),
  erpIdIdx: index('medicine_erp_id_idx').on(table.erpId),
  // Optimize lookups by name and company
  nameCompanyIdx: uniqueIndex('medicine_name_company_idx').on(table.name, table.companyId),
}));

// --- Images ---
export const images = pgTable('images', {
  id: uuid('id').defaultRandom().primaryKey(),
  url: text('url').notNull(),
  medicineId: uuid('medicine_id').references(() => medicines.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// --- AI Learning / Embeddings ---
export const aiLearning = pgTable('ai_learning', {
  id: uuid('id').defaultRandom().primaryKey(),
  medicineId: uuid('medicine_id').references(() => medicines.id).notNull(),
  imageId: uuid('image_id').references(() => images.id),
  // Depending on the Postgres extension, this could be a vector type if using pgvector
  // Using jsonb here to represent an array of floats until pgvector is enabled
  visionEmbedding: jsonb('vision_embedding'), 
  ocrData: jsonb('ocr_data'),
  confidenceScore: real('confidence_score'),
  isUserCorrected: boolean('is_user_corrected').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  medicineIdx: index('ai_learning_medicine_idx').on(table.medicineId),
}));

// --- Scans ---
export const scans = pgTable('scans', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id).notNull(),
  scanType: varchar('scan_type', { length: 50 }).notNull(), // 'audit', 'inbound', 'outbound'
  status: varchar('status', { length: 50 }).notNull().default('pending'), // 'pending', 'committed'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
}, (table) => ({
  userIdx: index('scan_user_idx').on(table.userId),
  createdAtIdx: index('scan_created_at_idx').on(table.createdAt),
}));

// --- Inventory ---
export const inventory = pgTable('inventory', {
  id: uuid('id').defaultRandom().primaryKey(),
  medicineId: uuid('medicine_id').references(() => medicines.id).notNull(),
  batchNumber: varchar('batch_number', { length: 100 }),
  expiry: timestamp('expiry'),
  quantity: integer('quantity').notNull().default(0),
  erpId: varchar('erp_id', { length: 100 }), // Future ERP integration
  lastUpdatedBy: uuid('last_updated_by').references(() => users.id),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  medicineIdx: index('inventory_medicine_idx').on(table.medicineId),
  batchIdx: index('inventory_batch_idx').on(table.batchNumber),
  expiryIdx: index('inventory_expiry_idx').on(table.expiry),
}));

// --- Inventory History ---
export const inventoryHistory = pgTable('inventory_history', {
  id: uuid('id').defaultRandom().primaryKey(),
  inventoryId: uuid('inventory_id').references(() => inventory.id).notNull(),
  scanId: uuid('scan_id').references(() => scans.id),
  userId: uuid('user_id').references(() => users.id).notNull(),
  oldQuantity: integer('old_quantity').notNull(),
  newQuantity: integer('new_quantity').notNull(),
  changeReason: varchar('change_reason', { length: 255 }), // 'scan', 'manual_correction'
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  inventoryIdx: index('history_inventory_idx').on(table.inventoryId),
  scanIdx: index('history_scan_idx').on(table.scanId),
  createdAtIdx: index('history_created_at_idx').on(table.createdAt),
}));

// --- Corrections ---
export const corrections = pgTable('corrections', {
  id: uuid('id').defaultRandom().primaryKey(),
  scanId: uuid('scan_id').references(() => scans.id),
  userId: uuid('user_id').references(() => users.id).notNull(),
  aiPredictedMedicineId: uuid('ai_predicted_medicine_id').references(() => medicines.id),
  actualMedicineId: uuid('actual_medicine_id').references(() => medicines.id).notNull(),
  reason: text('reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  actualMedicineIdx: index('correction_actual_medicine_idx').on(table.actualMedicineId),
}));

// --- User Settings (NEW) ---
export const userSettings = pgTable('user_settings', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id).notNull().unique(),
  geminiApiKey: text('gemini_api_key'), // Encrypted in production
  confidenceThreshold: real('confidence_threshold').default(0.5).notNull(), // 0-1 range
  selectedCamera: varchar('selected_camera', { length: 255 }), // Device ID or label
  ocrEngine: varchar('ocr_engine', { length: 50 }).default('gemini').notNull(), // 'gemini', 'tesseract', etc.
  darkMode: boolean('dark_mode').default(false).notNull(),
  debugPanelEnabled: boolean('debug_panel_enabled').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  userIdx: index('user_settings_user_idx').on(table.userId),
}));

// --- Reports ---
export const reports = pgTable('reports', {
  id: uuid('id').defaultRandom().primaryKey(),
  generatedBy: uuid('generated_by').references(() => users.id).notNull(),
  reportType: varchar('report_type', { length: 100 }).notNull(), // 'daily_summary', 'low_stock', etc.
  reportUrl: text('report_url'), // S3 or GCP Cloud Storage URL
  reportData: jsonb('report_data'), // Cached summary data
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  createdAtIdx: index('reports_created_at_idx').on(table.createdAt),
}));

// --- Relationships ---
export const companiesRelations = relations(companies, ({ many }) => ({
  medicines: many(medicines),
}));

export const medicinesRelations = relations(medicines, ({ one, many }) => ({
  company: one(companies, {
    fields: [medicines.companyId],
    references: [companies.id],
  }),
  inventory: many(inventory),
  aiLearning: many(aiLearning),
  images: many(images),
}));

export const imagesRelations = relations(images, ({ one }) => ({
  medicine: one(medicines, {
    fields: [images.medicineId],
    references: [medicines.id],
  }),
}));

export const aiLearningRelations = relations(aiLearning, ({ one }) => ({
  medicine: one(medicines, {
    fields: [aiLearning.medicineId],
    references: [medicines.id],
  }),
  image: one(images, {
    fields: [aiLearning.imageId],
    references: [images.id],
  }),
}));

export const scansRelations = relations(scans, ({ one, many }) => ({
  user: one(users, {
    fields: [scans.userId],
    references: [users.id],
  }),
  inventoryHistory: many(inventoryHistory),
  corrections: many(corrections),
}));

export const inventoryRelations = relations(inventory, ({ one, many }) => ({
  medicine: one(medicines, {
    fields: [inventory.medicineId],
    references: [medicines.id],
  }),
  history: many(inventoryHistory),
  lastUpdatedByUser: one(users, {
    fields: [inventory.lastUpdatedBy],
    references: [users.id],
  }),
}));

export const inventoryHistoryRelations = relations(inventoryHistory, ({ one }) => ({
  inventory: one(inventory, {
    fields: [inventoryHistory.inventoryId],
    references: [inventory.id],
  }),
  scan: one(scans, {
    fields: [inventoryHistory.scanId],
    references: [scans.id],
  }),
  user: one(users, {
    fields: [inventoryHistory.userId],
    references: [users.id],
  }),
}));

export const correctionsRelations = relations(corrections, ({ one }) => ({
  scan: one(scans, {
    fields: [corrections.scanId],
    references: [scans.id],
  }),
  user: one(users, {
    fields: [corrections.userId],
    references: [users.id],
  }),
  aiPredictedMedicine: one(medicines, {
    fields: [corrections.aiPredictedMedicineId],
    references: [medicines.id],
  }),
  actualMedicine: one(medicines, {
    fields: [corrections.actualMedicineId],
    references: [medicines.id],
  }),
}));

export const userSettingsRelations = relations(userSettings, ({ one }) => ({
  user: one(users, {
    fields: [userSettings.userId],
    references: [users.id],
  }),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  settings: one(userSettings, {
    fields: [users.id],
    references: [userSettings.userId],
  }),
  scans: many(scans),
  inventory: many(inventory),
  inventoryHistory: many(inventoryHistory),
  corrections: many(corrections),
  reports: many(reports),
}));

export const reportsRelations = relations(reports, ({ one }) => ({
  user: one(users, {
    fields: [reports.generatedBy],
    references: [users.id],
  }),
}));
