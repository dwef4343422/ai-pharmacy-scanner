# ROADMAP.md — Future Timeline & Feature Expansion Plan

This document outlines the visual, logical, and database roadmap for scaling the **AI Pharmacy Scanner** into a globally distributed medical inventory automation system.

---

## Phase 1: Core Foundation (Current - COMPLETED)
- [x] Initial design system, system colors, and iOS-style translucent navigation.
- [x] Web camera capture viewport utilizing high-fidelity constraint settings (`1080p`).
- [x] Integrate server-side Google GenAI (Gemini 1.5 Flash) vision recognition and OCR.
- [x] Relational schema definitions in Drizzle ORM mapping medicines, history, and users.
- [x] Interactive review panels with +/- count incrementers.
- [x] Active learning loop to capture corrections and save custom product contexts.
- [x] Export capabilities for PDF, Excel, and curated AI datasets.
- [x] Offline asset caching via Progressive Web App configuration.

---

## Phase 2: Offline Image Storage & Sync (Q3 2026)
- **Local IndexedDB Cache**: Cache captured images in IndexedDB if the user goes completely offline, queuing the images for automatic batch upload when a network connection is re-established.
- **Incremental Background Uploads**: Queue massive shelf snapshots to upload in small background chunks using Web Workbox synchronization APIs.
- **On-Device Preview Slicing**: Render canvas bounding boxes on the client image prior to server roundtrips, giving immediate visual feedback.

---

## Phase 3: Hardware Integrations & Advanced Scanning (Q4 2026)
- **Continuous Barcode Scanner Integration**: Integrate a lightweight Javascript library (e.g., `html5-qrcode`) to support continuous barcode scanning alongside general camera OCR.
- **Support for External USB/Bluetooth Scanners**: Allow pharmacists to plug in external hardware scanners, automatically focusing and incrementing items inside the Review Screen.
- **Multi-Camera Toggle**: Add camera source switching in settings to support multi-lens mobile devices (wide-angle, macro, telephoto) for precise close-up pill counts.

---

## Phase 4: Full Enterprise ERP Mapping (Q1 2027)
- **Bi-directional API Sync**: Sync inventory records in real-time with popular electronic health records (EHR) and enterprise resource planning (ERP) systems like SAP, Oracle Cerner, and Epic.
- **Batch Expiration Push Notifications**: Run cron-like service worker checks to trigger desktop/mobile system notifications when a medicine batch is within 30 days of expiring.
- **Audit Logging and Compliance Sheets**: Auto-generate DEA-compliant narcotics log sheets with digital signature captures.
