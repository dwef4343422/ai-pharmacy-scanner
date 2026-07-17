# Hardware Acceptance Test Plan & Testing Protocol
**Version:** 1.0.0  
**Target User:** Pharmacists, Quality Assurance Leads, and Pharmacy Technicians  
**Objective:** To validate the visual continuous-scan inventory system on physical hardware in a live pharmacy environment.

---

## 1. Required Hardware & Technical Specifications
To achieve optimal scanning performance and high-accuracy OCR text extraction, verify that the physical testing device meets or exceeds the following requirements:

| Component | Minimum Specification | Recommended Specification | Purpose |
| :--- | :--- | :--- | :--- |
| **Device Form Factor** | Tablet / iPad or Mobile Smart Terminal | iPad Pro (11" or 12.9") / Rugged Tablet | Portability and screen space for review |
| **Camera Sensor** | 8 Megapixel (Rear-Facing) | 12 Megapixel with Dual Pixel PDAF | Clear textual capture of small drug dosages |
| **Autofocus** | Contrast-Detection Autofocus | Continuous Phase-Detection Autofocus (PDAF) | Rapid focal correction during camera panning |
| **Webcam Resolution** | 720p (1280x720) at 30 FPS | 1080p (1920x1080) at 60 FPS | Prevents motion artifacts on slow pans |
| **Connectivity** | Wi-Fi 5 (802.11ac) or 4G LTE | Wi-Fi 6 (802.11ax) or 5G | Low-latency API response times (Mojo/Gemini) |

---

## 2. Environmental Calibration (Lighting & Distance)

### A. Lighting Requirements
* **Recommended Illuminance:** **500 to 800 lux** (standard bright clinical pharmacy or hospital lighting).
* **Glare Prevention:** Avoid placing fluorescent tube lights directly behind the operator to minimize bright white reflection/glare on glossy paper packaging or outer plastic blister wraps. If glare hot spots appear on the screen, tilt the camera slightly down or scan at an angle of 10–15 degrees.
* **Low Light Threshold:** Do not scan in rooms illuminated under **150 lux** (e.g., dark apothecary corners). Low light causes camera sensor noise, resulting in degraded OCR character accuracy.

### B. Distance Calibration
* **Shelf-to-Camera Distance:** Keep the lens between **30 cm to 50 cm (approx. 12 to 20 inches)** away from the front face of the medicine boxes.
* **Alignment:** Hold the tablet vertically aligned (parallel to the shelf face). Avoid tilting the camera upwards or downwards beyond 15 degrees, as extreme angles distort text geometry.

---

## 3. Operational Method & Pacing (Walking Speed)

This application is equipped with an **intelligent offscreen movement diff-mapping engine** that ignores blurry frames and restricts Gemini API calls during rapid shifts to minimize latency and transaction cost.

```
       [RAPID MOVEMENT]                   [HOLD STILL (600ms)]                   [SCAN TRIGGERED]
  ┌────────────────────────┐           ┌────────────────────────┐           ┌─────────────────────────┐
  │ Status: Camera Moving  │  ───────> │  Status: Camera Stable │  ───────> │ Status: Analyzing Frame │
  │ (API Calls Blocked)    │           │  (Motion Score < 6.0)  │           │ (Active OCR & Count)    │
  └────────────────────────┘           └────────────────────────┘           └─────────────────────────┘
```

1. **Walking & Scanning Pacing:**
   * **Do not stop and snap manually.**
   * Hold the tablet steady and pan across the shelf slowly from left to right.
   * **Pan Speed:** Approximately **0.3 to 0.5 meters per second** (about 1 foot per second).
2. **The "Hold and Scan" Rhythm:**
   * When arriving at a stack of medicines, **pause your arm movement for exactly 600 milliseconds** (about half a second).
   * The live UI will automatically detect stability, change the top status bar indicator to **"Camera Stable. Analyzing..."**, and run the analysis.
   * Once you hear the **confirmation beep** and see the green bounding boxes overlaying the packaging on the screen, resume slow panning to the next stack.
   * Already scanned products on the same shelf are automatically remembered and skipped to avoid duplicate billing.

---

## 4. Test Medicines & Reference Scenarios
Prepare a physical testing shelf containing a mixture of the following configurations to run the physical validation trials:

| Scenario ID | Name | Physical Setup Instructions | Expected Result |
| :--- | :--- | :--- | :--- |
| **TC-01** | **Single Box** | Place one clean medicine pack (e.g., *Lipitor 20mg*) isolated in the center of a shelf. | $100\%$ detection. Bounding box maps around the pack. |
| **TC-02** | **Multiple Identical** | Stack 3 identical boxes of the exact same medicine side-by-side. | Counts 3 units automatically. No duplicate entries generated. |
| **TC-03** | **Different Strengths** | Place *Amoxicillin 250mg* and *Amoxicillin 500mg* next to each other. | Recognizes separate strength entries accurately. |
| **TC-04** | **Mixed Shelf** | Arrange 5 different brands of medicine randomly on a single shelf level. | Detects and tags all 5 packages with separate green overlays. |
| **TC-05** | **Partially Hidden** | Place a price tag strip or clip-on label blocking up to 15% of the lower brand box. | Successful detection of the brand name and dosage details. |
| **TC-06** | **Rotated Box** | Stand one box vertically on its side edge while leaving another flat. | OCR engine parses vertical and horizontal text simultaneously. |
| **TC-07** | **Rapid Travel** | Pan the camera rapidly across the shelf at a fast speed (>1.5 m/s). | System triggers "Camera in Motion" warning. No fake scans. |

---

## 5. Performance Acceptance & Failure Criteria

### 🏆 Acceptance Criteria (Pass)
* **Stable Hold Accuracy:** $\ge 95\%$ correct product identification and dose strength validation on stable frames.
* **Duplicate Protection:** Zero duplicative queue lines for identical products scanned during a single continuous hold position.
* **API Safety Gate:** Zero Gemini API calls triggered during rapid panning or heavy hand shaking (Motion Score > 6.0).
* **Network Recovery:** If the network signal is lost, the system displays a clear **"Gemini API Error / Offline"** interface and enables manual item entry immediately.

### ❌ Failure Criteria (Fail)
* System registers and renders "ghost" boxes or fake detections when pointing at empty shelves.
* System duplicates a single package into multiple entries on the same camera freeze position.
* Average latency for a stable frame scan exceeds **3.5 seconds** on a standard 4G/LTE connection.

---

## 6. Real-world Audit Validation Ledger (For Pharmacist)

| Date | Pharmacist Initials | Scenario ID | Actual Count | Scanned Count | Match? (Y/N) | Motion Status (Stable/Moving) | Pass/Fail | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| | | TC-01 | | | | | | |
| | | TC-02 | | | | | | |
| | | TC-03 | | | | | | |
| | | TC-04 | | | | | | |
| | | TC-05 | | | | | | |
| | | TC-06 | | | | | | |
| | | TC-07 | | | | | | |
