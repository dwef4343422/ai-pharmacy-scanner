# KNOWN_ISSUES.md — Diagnostics & Troubleshooting

This document identifies potential hardware, software, and browser limitations with actionable steps for mitigation.

---

## 📸 1. Camera & Lens Blur on Older Mobile Devices
* **Symptom**: Vision models fail to extract clear text from small pill packaging or medical vials because the image is blurry.
* **Root Cause**: Older phone lenses lack close-range macro auto-focus. Standard camera streams might downsample screenshots to save bandwidth.
* **Mitigation**:
  - The application has been patched with `forceScreenshotSourceSize: true` and screenshot quality set to `1.0` to force full high-resolution `1080p` captures.
  - *Best Practice*: Instruct pharmacists to hold the medicine box roughly 20-30 centimeters away from the lens, ensuring proper ambient lighting, and let the camera lens auto-focus prior to hitting the shutter.

---

## 🔒 2. iOS/Safari Camera Access Denied
* **Symptom**: Tapping the Shutter button displays "Could not access camera. Please check permissions." on Apple iPhones.
* **Root Cause**: Apple Safari security protocols require explicit user interaction and secure domains (`https://` or `localhost`) to access webcams.
* **Mitigation**:
  - Ensure the application is served over `https://` (using a secure tunnel like `ngrok` if running or testing local configurations on physical handsets).
  - Reset mobile Safari permissions:
    1. Open iPhone **Settings**.
    2. Scroll down to **Safari**.
    3. Under *Settings for Websites*, tap **Camera** and set it to **Ask** or **Allow**.

---

## 📶 3. PWA Update Notification Delay
* **Symptom**: The client React application does not show newly deployed visual changes immediately.
* **Root Cause**: Progressive Web App service workers are configured with standard caching rules to enable offline operations. This means code is served locally from cache until a service worker refresh triggers.
* **Mitigation**:
  - Hard-reload the browser (e.g., `Ctrl` + `F5` on Windows/Chrome, or hold refresh on mobile Safari).
  - Once stable production environments are configured, add a "New Version Available - Update Now" notification banner using the `virtual:pwa-register` register callback hooks.

---

## 💡 4. Variable Lighting & Reflective Package Glare
* **Symptom**: Highly reflective cardboard or foil blister sheets create glare spots, obscuring active ingredient text.
* **Root Cause**: Direct overhead fluorescent lights in pharmacies reflecting off packaging materials.
* **Mitigation**:
  - Position the camera at a slight angle (e.g., 10-15 degrees off-parallel) relative to the packaging to reflect ambient light away from the sensor.
  - Ensure even side-lighting rather than sharp overhead spotlights where possible.
