# TODO.md — Tasks Checklist

This checklist tracks short-term engineering tasks, completed milestones, and future improvements.

---

## 🚀 Completed Core Features
- [x] **Setup Architecture**: Configure full-stack TypeScript project running Express server with Vite client middleware.
- [x] **Relational Schema**: Design comprehensive Drizzle schema tracking stock levels, batch numbers, historical scans, and user modifications.
- [x] **iOS Minimalist Shell**: Build bento-box metrics cards and high-contrast translucent bottom navigation tabs.
- [x] **Dual Resolution Streams**: Force high-resolution camera streams (`1080p` capture with standard aspect ratios) to ensure crisp text capture for OCR.
- [x] **Structured AI Prompts**: Engineer vision-language prompts using Gemini 1.5 Flash to return robust medicine counts, names, active dosages, and confidence levels.
- [x] **Manual Revision Screens**: Allow quick edits of item lists and counts before ledger commitment.
- [x] **Active Learning Interface**: Relay user modifications back to backend memory caches so future scans automatically match modified titles.
- [x] **Reporting Exporters**: Build export buttons supporting PDF, Excel, CSV, and JSON outputs.
- [x] **Curated Dataset Tool**: Support downloading CSV datasets of historical corrections to fine-tune future model weights.
- [x] **PWA Configuration**: Enable offline application shells via service workers.
- [x] **Rigorous Linting**: Ensure strict TypeScript typings.

---

## 🛠️ Performance & UX Polishing (Short-Term)
- [ ] **Shutter Visual Feedback**: Add an overlay flashing effect when capturing screenshots on mobile devices to mimic camera physical shutters.
- [ ] **Dynamic Search Highlighting**: Highlight searched text strings inside the Inventory Grid list cells.
- [ ] **Batch Import Tool**: Allow users to upload a spreadsheet of existing inventory to pre-populate stock levels.
- [ ] **Webcam Loader State**: Add skeleton shimmer loaders while webcams initialize streams.

---

## 🔒 Security & Scaling (Medium-Term)
- [ ] **Secure Session Tokens**: Replace simple mock authentication with HTTP-only session cookies.
- [ ] **Database Migration Scripts**: Establish migration files for easy PostgreSQL deployments on Cloud SQL.
- [ ] **Image Cloud Storage Binding**: Integrate Google Cloud Storage buckets to archive captured raw JPEGs, replacing local Base64 memories.
- [ ] **Redis Performance Caching**: Cache common catalog lookups to reduce backend API latency.
