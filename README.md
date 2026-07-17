# AI Pharmacy Inventory Scanner

An enterprise-grade, camera-first web application designed to automate physical inventory counting and auditing for pharmacies, clinics, and medical warehouses.

Using high-resolution camera snapshots, the system performs concurrent **Optical Character Recognition (OCR), Object Detection, Product Identification, and Quantity Estimation** via **Gemini 1.5 Flash**.

---

## Key Features

- 📸 **Immersive Multi-Item Scanner**: iOS-style minimalist camera viewfinder optimized for capturing high-density product shelves in a single tap.
- 🧠 **Multimodal AI Engine**: Unified visual recognition extracts medicine names, manufacturers, exact dosage strengths, and counts package clusters.
- ⚙️ **Active Learning & Teach AI**: Integrates user corrections back into the backend context loop, saving custom product definitions for future recognition accuracy.
- 📊 **Enterprise Reports Portal**: Export stock counts and auditing sheets to **PDF**, **Excel (.xlsx)**, **CSV**, or **JSON** instantly.
- 🗃️ **Curated AI Dataset Exporter**: Export user-corrected OCR label sheets in CSV or JSON formats to assist with downstream local vision model training.
- 📶 **Progressive Web App (PWA)**: Support for standalone home screen installs, fluid transitions, and asset caching for offline usage.

---

## Tech Stack

- **Frontend**: React 19, Vite 6, Tailwind CSS 4, Motion (Animations), Zustand 5 (State)
- **Backend**: Node.js, Express, esbuild
- **AI Engine**: Google GenAI SDK (`@google/genai` with Gemini 1.5 Flash)
- **Database Mapping**: Drizzle ORM (PostgreSQL)

---

## Quick Start (Local Run)

### 1. Configure Environment Variables
Create a `.env` file in the project root:
```env
GEMINI_API_KEY=your_google_ai_studio_api_key
NODE_ENV=development
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Run Development Server
```bash
npm run dev
```
Open your browser and navigate to `http://localhost:3000`.

---

## Production Build & Run
To compile frontend static bundles and package the custom Node Express server into a standalone bundled `.cjs` file:

```bash
# Build & bundle assets
npm run build

# Start production server
npm run start
```

---

## Testing the Camera on Phones
Modern browsers require a secure context (HTTPS) to enable webcam hardware.
To test on actual mobile phones over your local network, proxy your local server using a secure tunnel provider like **ngrok**:
```bash
npx ngrok http 3000
```
Open the secure `https://...ngrok-free.app` link on your phone.
