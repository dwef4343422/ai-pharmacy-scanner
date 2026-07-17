# ARCHITECTURE.md — System Architecture & Design Specification

---

## 1. Executive Summary
The **AI Pharmacy Scanner** is a camera-first web application designed to automate physical inventory counting and auditing for pharmacies, clinics, and medical warehouses. 

To support high-throughput, sub-second scanning latency, robust offline capability, and low computing overhead, the system transitions from a purely cloud-based AI scanner to a **Hybrid Edge-Cloud Architecture**. 

This document specifies the target architecture, component communication flows, edge processing models, database schema relations, and the fallback processing pipelines.

---

## 2. Hybrid Edge-Cloud Architecture
Operating in pharmacy environments demands extreme resilience. Network connections can drop in deep basements or steel-reinforced warehouses. To solve this, our architecture leverages a high-speed local processing loop, communicating with cloud-hosted intelligence only as a fallback.

```
┌────────────────────────────────────────────────────────┐
│                      Client Device                     │
│  ┌──────────────────┐             ┌─────────────────┐  │
│  │   Webcam Stream  │────────────►│  OpenCV Engine  │  │
│  └──────────────────┘             └────────┬────────┘  │
│                                            │           │
│  ┌──────────────────┐                      ▼           │
│  │  Local DB Match  │◄─────────────[Local YOLO + OCR]  │
│  │   (IndexedDB)    │                      │           │
│  └────────┬─────────┘                      ▼           │
│           │ Success?                  Confidence?      │
│           ├───────────┐                    │           │
│           │ YES       │ NO                 ▼           │
│           ▼           ▼               (Uncertain)      │
│     ┌───────────┐  ┌──────────────────────┐            │
│     │  Commit   │  │  Push to Express API │────────┐   │
│     │ Inventory │  │  for Cloud Fallback  │        │   │
│     └───────────┘  └──────────────────────┘        │   │
└────────────────────────────────────────────────────┼───┘
                                                     │ HTTP / REST
                                                     ▼
┌────────────────────────────────────────────────────────┐
│                     Express Server                     │
│  ┌──────────────────────────────────────────────────┐  │
│  │  /api/recognize-product                          │  │
│  │  - Parses package features                       │  │
│  │  - Fallback: Triggers Gemini 1.5 Cloud Model     │  │
│  │  - Stores user corrections in active dataset     │  │
│  └──────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────┘
```

---

## 3. Core Architectural Modules

### A. Image Preprocessing (OpenCV)
- **Task**: Standardizes input frames from high-density webcam feeds.
- **Implementation**: Applies perspective alignment, grayscale transformations, and adaptive thresholding.
- **Outcome**: Minimizes package glare from fluorescent overhead lighting and highlights brand labels, active dosage numbers, and barcodes.

### B. Object Detection (YOLO)
- **Task**: High-speed, frame-by-frame identification and box boundaries tracking.
- **Implementation**: Utilizes an ultra-lightweight YOLO model (e.g., YOLOv8-nano or YOLOv11-nano) exported to ONNX format and run on-device or on a local gateway.
- **Outcome**: Isolates medicine boxes, counts shelf packaging clusters, and outputs cropped regions of interest (ROIs) for subsequent text processing in under 30ms.

### C. Text Extraction (PaddleOCR)
- **Task**: Precise Optical Character Recognition (OCR) on cropped bounding boxes.
- **Implementation**: PaddleOCR's lightweight multilingual models extract active ingredient titles, drug names, strengths, and barcode numerals.
- **Outcome**: Gathers unstructured text keys without demanding server processing power.

### D. Local Database Matching Engine
- **Task**: Rapid matching of unstructured text keys against the official catalog.
- **Implementation**: Searches local IndexedDB or a synchronized SQLite edge database using fuzzy string matching and regex parsers.
- **Outcome**: Maps the scanned box to the exact pharmaceutical product index instantly.

### E. Gemini 1.5 Flash Cloud Fallback
- **Task**: Handles anomalous packaging designs, damaged box labels, handwritten corrections, and multi-drug compound boxes.
- **Implementation**: Triggered when the local match engine outputs a confidence score below `0.80`. Decodes the high-res image payload and performs full-capacity multimodal classification.
- **Outcome**: Resolves difficult edge cases, feeding the verified result back to the local database knowledge map via our Active Learning pipeline.

---

## 4. Database Schema Design (SQLite & PostgreSQL)
Our schema, defined in `/src/db/schema.ts`, supports robust audit tracking, learning feedback loops, and stock ledger logs:

* **`inventory`**: Tracks real-time stock balances, batch codes, and expiration timestamps.
* **`inventory_history`**: Holds an immutable financial ledger tracking all stock adjustments.
* **`ai_learning`**: Aggregates raw OCR characters, captured image locations, and corrected label datasets to fine-tune local YOLO and PaddleOCR engines.
* **`corrections`**: Logs manual edits applied by pharmacists, providing clear performance metrics of the hybrid model.
