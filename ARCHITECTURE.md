# AI Pharmacy Scanner - Architecture & Design Specification

## 1. System Architecture Overview

### Frontend Architecture (React 19 + TypeScript)
The frontend is a mobile-first PWA optimized for iPhone Safari with the following layers:

**Presentation Layer:**
- Bottom tab navigation with 5 main sections: Scanner, Inventory, Dashboard, Reports, Settings
- Responsive layouts using Tailwind CSS 4 with OKLCH color model
- Elegant UI components from shadcn/ui for consistency

**State Management:**
- Zustand for global state (scan results, inventory, settings)
- React Query (tRPC) for server state and caching
- Local IndexedDB for offline persistence

**AI/ML Pipeline (Client-Side):**
- YOLO ONNX inference via onnxruntime-web (30ms target per frame)
- ByteTrack multi-object tracker for deduplication
- Tesseract.js for OCR text extraction
- Fuse.js for fuzzy medicine database matching

### Backend Architecture (Node.js + Express + tRPC)
The backend provides:

**tRPC Routers:**
- `medicine.list()` - Fetch local medicine database
- `scan.create()` - Save scan results with metadata
- `scan.list()` - Retrieve scan history
- `inventory.list()` - Get current inventory state
- `inventory.update()` - Update item counts
- `export.csv()` - Generate CSV export
- `export.json()` - Generate JSON export with images
- `export.dataset()` - Export labeled dataset for active learning
- `gemini.identify()` - Cloud fallback for ambiguous items

**Database (MySQL via Drizzle ORM):**
- `medicines` - Product catalog with names, ingredients, barcodes
- `scans` - Individual scan records with timestamps and metadata
- `inventory_items` - Current stock levels and locations
- `datasets` - Labeled training data (Base64 images + corrections)
- `users` - Pharmacist accounts with roles

**Storage (S3):**
- Raw frame captures for dataset curation
- Exported CSV/JSON files
- Labeled image datasets

### Cloud Integration
- **Gemini 1.5 Flash** - Fallback for OCR failures and ambiguous identifications
- **Google Cloud Storage** - Optional for large dataset exports

---

## 2. Database Schema

### medicines Table
```sql
CREATE TABLE medicines (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  manufacturer VARCHAR(255),
  activeIngredient VARCHAR(255),
  strength VARCHAR(100),
  dosageForm VARCHAR(100),
  barcode VARCHAR(100) UNIQUE,
  packaging JSON,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### scans Table
```sql
CREATE TABLE scans (
  id INT PRIMARY KEY AUTO_INCREMENT,
  userId INT NOT NULL,
  medicineId INT,
  detectedName VARCHAR(255),
  confidence DECIMAL(3,2),
  rawFrame LONGBLOB,
  boundingBox JSON,
  ocrText TEXT,
  geminiUsed BOOLEAN DEFAULT FALSE,
  correctedName VARCHAR(255),
  correctedManufacturer VARCHAR(255),
  quantity INT DEFAULT 1,
  location VARCHAR(255),
  sessionId VARCHAR(100),
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (userId) REFERENCES users(id),
  FOREIGN KEY (medicineId) REFERENCES medicines(id)
);
```

### inventory_items Table
```sql
CREATE TABLE inventory_items (
  id INT PRIMARY KEY AUTO_INCREMENT,
  medicineId INT NOT NULL,
  quantity INT DEFAULT 0,
  location VARCHAR(255),
  lastUpdated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (medicineId) REFERENCES medicines(id)
);
```

### datasets Table
```sql
CREATE TABLE datasets (
  id INT PRIMARY KEY AUTO_INCREMENT,
  userId INT NOT NULL,
  scanId INT,
  imageUrl VARCHAR(500),
  label VARCHAR(255),
  confidence DECIMAL(3,2),
  exportedAt TIMESTAMP,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (userId) REFERENCES users(id),
  FOREIGN KEY (scanId) REFERENCES scans(id)
);
```

---

## 3. Design System

### Color Palette (OKLCH Format)
**Primary Brand:**
- Primary: `oklch(0.55 0.15 250)` - Professional blue
- Primary Foreground: `oklch(0.98 0.01 250)` - Near white

**Semantic Colors:**
- Success (Green): `oklch(0.68 0.15 142)` - Confirmed detections
- Warning (Yellow): `oklch(0.85 0.18 85)` - Detecting state
- Danger (Red): `oklch(0.55 0.15 25)` - Errors
- Neutral: `oklch(0.5 0.02 250)` - Text and borders

**Background & Surface:**
- Background: `oklch(0.98 0.01 250)` - Clean white
- Surface: `oklch(0.96 0.01 250)` - Subtle gray
- Border: `oklch(0.88 0.02 250)` - Light dividers

### Typography
- **Font Family:** Inter (via Google Fonts)
- **Headings:** 600-700 weight, 1.2 line height
- **Body:** 400 weight, 1.5 line height
- **Monospace:** Fira Code for technical values

### Spacing System
- Base unit: 4px
- Scale: 4, 8, 12, 16, 24, 32, 48, 64px
- Padding/Margin: Use multiples of base unit

### Component Styling
- Border Radius: 8px (standard), 12px (large), 4px (small)
- Shadows: Soft shadows for elevation (0 2px 8px rgba(0,0,0,0.1))
- Transitions: 200ms ease-out for UI interactions
- Focus States: 2px solid primary outline with 4px offset

---

## 4. Mobile-First Responsive Design

### Viewport Optimization for iPhone
- Safe area insets for notch/Dynamic Island
- Bottom tab navigation positioned above safe area
- Review drawer slides up from bottom with safe area padding

### Breakpoints
- Mobile: 320px - 640px (primary target)
- Tablet: 641px - 1024px
- Desktop: 1025px+ (fallback)

### iPhone Safari Specific
- Disable zoom on input focus: `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">`
- Use `position: fixed` for bottom nav with `bottom: env(safe-area-inset-bottom)`
- Prevent rubber-band scroll on body

---

## 5. AI/ML Pipeline Specification

### YOLO ONNX Inference
- Model: YOLOv8n (nano) or YOLOv5s (small) for speed
- Input: 640x640 RGB frames
- Output: Bounding boxes with class probabilities
- Target Latency: <30ms per frame on mobile
- Confidence Threshold: 0.5 (configurable)

### ByteTrack Multi-Object Tracker
- Tracks objects across frames using IoU (Intersection over Union)
- Assigns Track IDs to prevent duplicate counts
- State Machine:
  - **Yellow (Detecting):** New track or <2 frames confirmed
  - **Green (Confirmed):** ≥2 consecutive frames with high IoU
- Deduplication: Same Track ID across frames = single item

### Tesseract.js OCR
- Extracts text from detected regions (bounding box ROIs)
- Focuses on: Brand names, active ingredients, dosage
- Confidence threshold: 0.7 (configurable)
- Fallback to Gemini if OCR confidence < threshold

### Fuse.js Fuzzy Matching
- Searches local medicine database
- Threshold: 0.6 (60% match required)
- Fields: name, manufacturer, activeIngredient
- Returns top 3 matches for review

### Gemini 1.5 Flash Fallback
- Triggered when: OCR confidence < threshold OR Fuse.js match < threshold
- Input: Raw frame image + extracted text
- Output: Structured JSON with medicine details
- Rate limit: 1 request per ambiguous item (cached)

---

## 6. Data Flow Diagram

```
Camera Frame
    ↓
[YOLO ONNX Inference] → Bounding Boxes
    ↓
[ByteTrack] → Track IDs + State (Yellow/Green)
    ↓
[Tesseract.js OCR] → Extracted Text
    ↓
[Fuse.js Matching] → Local Database Match
    ↓
    ├─→ High Confidence Match → Inventory Update
    └─→ Low Confidence → [Gemini 1.5 Flash] → Fallback Identification
    ↓
[Review Panel] → Pharmacist Edits (Name, Qty, Location)
    ↓
[Commit to Inventory] → Database Update + Dataset Capture
```

---

## 7. Offline-First Architecture

### Service Worker Strategy
- Cache YOLO ONNX model (50-100MB)
- Cache Tesseract.js WASM binaries
- Cache UI assets and Tailwind CSS
- Sync scan results when online

### IndexedDB Schema
- `scans_pending` - Unsync'd scan results
- `medicines_cache` - Local medicine database copy
- `settings` - User preferences

### Sync Strategy
- Queue scans locally while offline
- Sync to server when connection restored
- Conflict resolution: Server wins (latest timestamp)

---

## 8. Performance Targets

| Metric | Target | Notes |
|--------|--------|-------|
| YOLO Inference | <30ms | Per frame on mobile |
| OCR Processing | <500ms | Per detected region |
| Gemini Fallback | <3s | Cloud round-trip |
| Frame Rate | 24-30 FPS | Smooth camera preview |
| Initial Load | <2s | With service worker cache |
| ONNX Model Size | <100MB | Compressed on disk |

---

## 9. Security & Privacy

- **API Keys:** Gemini API key stored in backend env only
- **User Data:** Encrypted at rest in database
- **Frames:** Raw frames stored only for active learning (user consent)
- **Offline:** All sensitive operations work without network
- **CORS:** Restricted to pharmacy domain only

---

## 10. Deployment Strategy

- **Frontend:** Vite SPA deployed to Manus WebDev
- **Backend:** tRPC API on Node.js + Express
- **Database:** MySQL on Manus managed database
- **Storage:** S3 for exports and datasets
- **PWA:** Service worker for offline + install prompt

---

## 11. Future Enhancements

1. **FastAPI Backend Migration** - Port to Python for native ML inference
2. **On-Device Model Training** - Retrain YOLO/OCR with exported datasets
3. **Multi-Pharmacy Support** - Sync across multiple locations
4. **Barcode Scanning** - ZXing.js for barcode detection
5. **Computer Vision Analytics** - Shelf layout analysis and stock prediction
