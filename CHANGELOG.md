# CHANGELOG.md — Revision History

All notable changes and architectural updates made to the **AI Pharmacy Scanner** project are documented here.

---

## [1.0.0] - 2026-07-12
### Added
- **Interactive Reports Hub**: Integrated a tabbed analytical reports dashboard separating real-time physical stock parameters, historical scan logs, and active learning metrics.
- **Advanced Exporters**: Connected `jspdf` and `xlsx` modules allowing on-the-fly downloads of PDF, Excel, CSV, and JSON templates.
- **PWA Configuration**: Set up Service Worker assets caching and offline support structures.
- **High-Definition Stream Settings**: Configured `react-webcam` to pull native `1080p` resolutions and locked screenshot aspect ratios to solve mobile lens downsampling.
- **Labeled Dataset Downloader**: Added options to export user corrections in CSV and JSON formats to support future vision model fine-tuning.

---

## [0.9.0] - 2026-07-11
### Added
- **Active Learning Engine**: Built POST routes `/api/learn-product` to save customized drug descriptions and manufacturers, feeding user-corrected entries into future recognition prompt contexts.
- **Structured Verification Sheets**: Introduced inline editable form fields inside review components to correct AI counts before submitting values to state stores.
- **Bento-Style Dashboard**: Designed modular layout indicators displaying Unique Items, Low Stock metrics, and historical scan trends.

---

## [0.5.0] - 2026-07-10
### Added
- **Full-stack API Routing**: Setup Express router inside `server.ts` to coordinate API requests and proxy calls securely.
- **Multimodal Gemini Integration**: Wired `@google/genai` model payloads using Gemini 1.5 Flash to return structural JSON lists matching text characters and packaging boxes.

---

## [0.1.0] - 2026-07-09
### Added
- **Relational Schema**: Established Postgres mapping structures in `/src/db/schema.ts` defining columns for batch numbers, history log sheets, and active training data.
- **Responsive Layout Shell**: Programmed modern Tailwind CSS layout screens featuring high-contrast system-level styling and animated slide-in transitions.
