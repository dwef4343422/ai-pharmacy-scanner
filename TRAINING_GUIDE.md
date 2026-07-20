# Custom Medicine Detector Training Guide

This guide will walk you through the entire process of training a custom AI model (YOLO11) to detect medicine boxes in your pharmacy, and how to integrate it into your AI Pharmacy Scanner application.

No prior AI experience is required. Follow these steps carefully to achieve high accuracy.

## 1. Dataset Collection Strategy (Inside the Pharmacy)
To train an AI, it needs to see what it will be looking for in the real world. You need to take pictures of your medicine boxes.

*   **Quantity:** Aim for at least 1,000 to 3,000 images total.
*   **Variety is Key:** Take pictures of different medicines on different shelves.
*   **Real-World Conditions:** Take pictures using the same device (e.g., iPhone or Android tablet) that will be running the scanner app.
*   **Angles & Distances:** Take photos from straight on, slightly above, slightly below, and from varying distances (close-ups of a few boxes, wide shots of a whole shelf).
*   **Clutter:** Include photos of messy shelves, boxes stacked behind each other, and partially hidden boxes. The AI needs to learn what a real pharmacy looks like.

## 2. Image Quality Recommendations
*   **Resolution:** You don't need 4K photos. 1080p (or standard smartphone camera resolution) is plenty. Very large images will just slow down training.
*   **Lighting:** Ensure the lighting is similar to what the app will experience. If your pharmacy has fluorescent lights, take photos under those lights. Avoid extreme glare on glossy medicine boxes if possible.
*   **Focus:** Ensure the medicine boxes are in focus. Blurry images will confuse the AI.

## 3. Annotation Rules
Annotation is the process of drawing bounding boxes around the medicine boxes in your images so the AI knows what to look for. We recommend using a free tool like **Roboflow** for this.

*   **Tight Bounding Boxes:** Draw the box as tightly as possible around the visible part of the medicine box. Do not include too much background empty space.
*   **Occluded (Hidden) Objects:** If a box is partially hidden behind another, draw the bounding box *only around the visible portion* of the hidden box.
*   **Consistency:** Be consistent. If you decide to annotate small vials, annotate them in every image. For this project, stick to annotating distinct "medicine boxes" or "medicine bottles".
*   **Classes:** For this application, you only need one class label: `medicine`. (The OCR and Barcode scanner will handle identifying *which* medicine it is).

## 4. Best Roboflow Preprocessing Settings
Once you upload your annotated images to Roboflow, apply these Preprocessing settings before generating a dataset version:

*   **Auto-Orient:** Apply (Discards EXIF orientation data).
*   **Resize:** Stretch to `640x640`. (YOLO models work best with square images, and 640 is the standard size for a good balance of speed and accuracy).

## 5. Best Roboflow Augmentation Settings
Augmentation creates modified copies of your images to make the AI more robust against different conditions.

*   **Outputs per training example:** Set to 3 (This triples your dataset size).
*   **Flip:** Horizontal (Helps if boxes are placed upside down or text is mirrored).
*   **Crop:** 0% Minimum Zoom, 15% Maximum Zoom (Simulates getting closer to the shelf).
*   **Rotation:** Between -15° and +15° (Accounts for tilted cameras or boxes).
*   **Brightness:** Between -15% and +15% (Helps with shadows or bright lights).
*   **Blur:** Up to 1.25px (Helps the model recognize slightly out-of-focus boxes).

## 6. Recommended YOLO11 Training Parameters
You can train the model directly in Roboflow, or export the dataset (as YOLOv11 format) and train it using Google Colab (free).

If using Google Colab and the Ultralytics YOLO11 library, use these parameters:
*   **Model Size:** Start with `yolo11n.pt` (Nano). It is the fastest and best for mobile/web browsers.
*   **Epochs:** `100` (How many times the AI looks at the whole dataset).
*   **Image Size (imgsz):** `640`
*   **Batch Size:** `16` (If your Colab crashes due to memory, lower this to 8).

*Command line example:*
`yolo train data=data.yaml model=yolo11n.pt epochs=100 imgsz=640`

## 7. Exporting the Trained Model to ONNX
The web browser cannot run standard YOLO `.pt` files. It requires the **ONNX** format.
After training finishes, run this command in your Colab notebook or terminal:

`yolo export model=runs/detect/train/weights/best.pt format=onnx`

This will generate a file named `best.onnx`.

## 8. How to Replace the Fallback Detector
1.  Rename your downloaded `best.onnx` file to `medicine_detector.onnx`.
2.  Open your AI Pharmacy Scanner project files.
3.  Place the `medicine_detector.onnx` file into the `/public/models/` folder. (Create the `models` folder if it doesn't exist).
4.  The application will automatically detect this new file, load it using ONNX Runtime Web, and disable the COCO-SSD fallback model. You can verify this in the "Model Status" page in the App Settings.

## 9. Performance Benchmarking
Once your model is loaded, you can monitor its performance:
1.  Open the App and go to **Settings**.
2.  Turn on the **Performance Debug Panel**.
3.  Go to the Scanner screen.
4.  Look at the top left corner. You want to see:
    *   **Detector Load:** Under 30ms is excellent for web.
    *   **FPS:** Around 20-30 FPS is ideal for a smooth experience.

If your FPS is too low, ensure you trained the Nano (`yolo11n.pt`) model, not a larger one.

## 10. Maintenance Strategy (Continuous Improvement)
AI models get better the more data they see.
1.  **Use the Dataset Builder:** The App includes a "Dataset Manager" (DatasetBuilderMode). When the AI struggles to detect a specific shelf or new type of box, use this mode in the app to capture those frames.
2.  **Export and Upload:** Export the dataset from the app and upload those specific hard-to-detect images to your Roboflow project.
3.  **Correct Mistakes:** In Roboflow, annotate these new images correctly.
4.  **Re-train:** Generate a new dataset version in Roboflow, re-train your YOLO11 model, export to ONNX, and replace the old file in the `/public/models/` folder.
5.  **Repeat:** Do this once a month for the first few months to create an incredibly robust, custom-tailored detector for your specific pharmacy.
