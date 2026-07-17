# PROJECT_SUMMARY.md — Master Handoff & Edge-Hybrid Architecture Review

---

## 1. Project Overview & Main Goal
The **AI Pharmacy Scanner** is an enterprise-grade, camera-first web application designed to automate physical inventory counting and auditing for pharmacies, clinics, and medical warehouses. 

In high-throughput pharmacy environments, manual stocktaking is a major operational bottleneck. Pharmacists spend hours counting boxes, verifying active ingredients, reading barcodes, and updating records. The **AI Pharmacy Scanner** streamlines this with a high-fidelity camera stream that automates multi-product recognition, quantity counting, and dataset curation.

---

## 2. Completed Architecture Review

### Objectives of the Review:
1. **Remove Unnecessary Complexity**: Transition from heavy, repetitive, and expensive cloud LLM payloads for raw tracking toward a streamlined local-first edge pipeline.
2. **Optimize for Speed & Cost**: Real-time bounding box tracking must execute in under 30ms locally on device, bypassing round-trip API delays. Cloud Gemini models are invoked strictly as an intelligent fallback.
3. **Simple & Production-Ready MVP**: Build a lean, reliable core that can be deployed today on Node.js/Express, while defining a pristine path for Version 2 transition to a FastAPI (Python) backend with SQLite local persistence.

---

## 3. The Target Architecture Design

```
                  ┌────────────────────────────────────────┐
                  │          Camera Viewfinder             │
                  └──────────────────┬─────────────────────┘
                                     │ Raw Image Frame
                                     ▼
                  ┌────────────────────────────────────────┐
                  │       OpenCV Image Preprocessing       │
                  │  (Grayscale, Thresholding, Alignment)  │
                  └──────────────────┬─────────────────────┘
                                     │ Enhanced Image
                                     ▼
                  ┌────────────────────────────────────────┐
                  │     Local YOLO Object Detection        │
                  │   (Package Box Bounding Boxes)         │
                  └──────────────────┬─────────────────────┘
                                     │ Detected BBoxes
                                     ▼
                  ┌────────────────────────────────────────┐
                  │         Local PaddleOCR Engine         │
                  │    (Text & Active Ingredient Extract)  │
                  └──────────────────┬─────────────────────┘
                                     │ Extracted Text
                                     ▼
                  ┌────────────────────────────────────────┐
                  │     Local Medicine Match & DB          │
                  │   (Instant matching with local DB)     │
                  └──────────────────┬─────────────────────┘
                                     │
                    ┌────────────────┴────────────────┐
                    │ Match Success?                  │
                    ├─────────────────┬───────────────┤
                    │ YES             │ NO            │
                    ▼                 ▼               ▼
         ┌───────────────────┐     ┌─────────────────────┐
         │ Commit Inventory  │     │   Gemini 1.5 Cloud  │
         │ (Instant / Local) │     │   Fallback API      │
         └───────────────────┘     │ (Deep Multimodal)   │
                                   └──────────┬──────────┘
                                              │ Result
                                              ▼
                                   ┌─────────────────────┐
                                   │ Add to Active       │
                                   │ Learning Schema     │
                                   └─────────────────────┘
```

### A. Frontend Specifications
* **Framework Stack**: React 19 + TypeScript + Tailwind CSS.
* **PWA Service**: Built-in support for service worker offline page loads, asset caching, and webmanifest installations.
* **Mobile-First Responsiveness**: Designed specifically to work seamlessly on mobile screens and iPhone Safari, supporting active portrait viewports with custom bottom translucent drawers.

### B. Backend Specifications (Target V2 Migration)
* **Framework**: FastAPI (Python) to natively host machine learning runtime inference threads (YOLO/PaddleOCR).
* **Database**: SQLite for Version 1 to guarantee zero-configuration local setups, easily upgradeable to PostgreSQL via Drizzle/SQLAlchemy later.

### C. The Local AI Pipeline Spec
1. **OpenCV Preprocessing**: Adjusts perspective skew, crops individual regions of interest (ROIs), and applies adaptive contrast thresholding to optimize raw packaging text under ambient pharmacy light.
2. **YOLO Package Detection**: Runs an ultra-lightweight YOLO model to detect package boxes, blister sheets, and vial boundaries in real-time. Bounding box state rules:
   * **Yellow (= Detecting)**: Indicates an item currently being tracked but not yet stabilized.
   * **Green (= Confirmed)**: Indicates the item has been stably tracked for at least 2 consecutive frames, confirming detection.
3. **PaddleOCR Extraction**: Local lightweight OCR that reads brand names, manufacturer logos, and active chemical compound strengths.
4. **Local Medicine Database Matching**: Merges extracted keywords and visible barcodes against local product lists.
5. **Gemini Fallback**: Automatically fallback to Gemini 1.5 Flash *only* when local matching returns high ambiguity, unknown products, or heavily damaged packages.

---

## 4. Key Scanner Requirements Met

### A. Preventing Duplication (De-duplication)
* To prevent duplicate counts as pharmacists scan shelves or pan the camera, the system utilizes an **Intersection over Union (IoU) Multi-Object Tracker** (`src/lib/tracker.ts`).
* Items are assigned a unique Track ID. When the camera moves, the tracker matches bounding boxes with existing tracks based on Spatial Overlap (IoU). The item's spatial position is updated, but its ID and counted status are preserved.

### B. Handling Multiple Identical Packages
* Multiple identical boxes placed side-by-side or stacked on shelves are correctly identified as separate physical entities. The YOLO detector outputs individual bounding box coordinate sets, which are tracked independently as distinct spatial Track IDs.

### C. Editable Verification
* Results are presented in an intermediate, structured Review Screen. Pharmacists can edit names, manufacturers, or manually increment counts using fast `+`/`-` button widgets before committing state transitions to the final ledger.

### D. Automated Dataset Curation
* The active learning pipeline captures user-corrected labels along with their visual context (Base64 raw frames) to automatically compile labeled datasets. These curated pairs are saved locally and can be exported as standard CSV or JSON format lists to assist in training on-device YOLO and PaddleOCR weights in the future.

---

## 5. Local Setup & Windows Run Guide

### A. Prerequisites
1. **Node.js**: Version `18.x` or `20.x` (LTS is recommended).
2. **Git**: Source control framework.
3. **Google Gemini API Key**: Needed for fallback vision recognition.

### B. Environment Setup
Create a file named `.env` in the root folder of the project:
```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
NODE_ENV=development
```

### C. How to Run (Development)
```powershell
# Navigate to workspace
cd path/to/ai-pharmacy-scanner

# Install node dependencies
npm install

# Start full-stack dev server
npm run dev
```
Open `http://localhost:3000` inside your browser.

### D. How to Build (Production)
```powershell
# Compile the React frontend and CJS server bundle
npm run build

# Start the optimized service
npm run start
```

---

## 6. Directory Structure & Technology Stack

### Technical Directory Layout
```text
/
├── server.ts                 # Full-stack Node.js + Express entry point
├── package.json              # App dependencies & run scripts
├── vite.config.ts            # Vite bundler & PWA service rules
├── src/
│   ├── main.tsx              # React entry mount
│   ├── App.tsx               # Client routes & shell layout
│   ├── index.css             # Tailwind 4 CSS styles
│   ├── components/
│   │   ├── AppLayout.tsx     # Navigation shell & translucent bottom tabs
│   │   └── PageTransition.tsx# Fluid slide animations container
│   ├── db/
│   │   └── schema.ts         # Relational tables mapping
│   ├── lib/
│   │   ├── tracker.ts        # IoU tracking & stabilization algorithms
│   │   └── utils.ts          # Tailwind CSS merge utility
│   ├── pages/
│   │   ├── Dashboard.tsx     # Bento metrics board
│   │   ├── Scanner.tsx       # Live viewfinder and editable review panels
│   │   ├── Inventory.tsx     # Stock logs & product grids
│   │   └── Reports.tsx       # Analytics & dataset export sheets
│   └── store/
│       └── inventoryStore.ts # Global state persistence management (Zustand)
```

---

## 7. Future Roadmap & Model Training Path
1. **Local WebAssembly Compilation**: Compile and bundle YOLO ONNX formats and PaddleOCR WASM binaries to perform on-device text readings inside client browser worker threads.
2. **FastAPI Backend Transition**: Port Node.js Express server to a lightweight FastAPI (Python) setup once local native Python inference models are deployed.
3. **Database Port**: Switch SQLite local engine to PostgreSQL for central clinic databases when multiple concurrent pharmacists join the system.
