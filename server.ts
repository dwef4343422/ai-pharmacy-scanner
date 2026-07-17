import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import Tesseract from "tesseract.js";
import 'dotenv/config';

// The system prompt explicitly tells me to check process.env.GEMINI_API_KEY
// But we should initialize lazily to avoid startup crashes if missing.
let ai: GoogleGenAI | null = null;
function getAI(): GoogleGenAI {
  if (!ai) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is required");
    }
    ai = new GoogleGenAI({ apiKey });
  }
  return ai;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware to parse large JSON bodies (base64 images)
  app.use(express.json({ limit: '50mb' }));

  // API Route for analyzing frames
  app.post("/api/scan-frame", async (req, res) => {
    try {
      const { imageBase64 } = req.body;
      if (!imageBase64) {
        return res.status(400).json({ error: "Missing imageBase64" });
      }

      let detections = [];
      try {
        const aiClient = getAI();

        // We ask Gemini to detect medicine packages and return bounding boxes
        const prompt = `
          You are a highly accurate pharmacy inventory AI.
          Detect every medicine box/package visible in the image.
          Ignore blurry objects, reflections, hands, people, and shelf labels.
          If there are multiple identical packages, detect each one separately.

          Return a JSON object with a "detections" array, where each object represents one medicine package and has the following structure:
          {
            "detections": [
              {
                "box_2d": [ymin, xmin, ymax, xmax], // Bounding box coordinates normalized from 0 to 1000
                "label": "Medicine Name and Dosage",
                "company": "Company Name",
                "confidence": 0.95 // Number between 0 and 1
              }
            ]
          }
        `;

        // The base64 data comes in as a data URL: 'data:image/jpeg;base64,...'
        const base64Data = imageBase64.split(",")[1] || imageBase64;

        const response = await aiClient.models.generateContent({
          model: "gemini-3.1-flash-lite",
          contents: [
            prompt,
            {
              inlineData: {
                data: base64Data,
                mimeType: "image/jpeg",
              },
            },
          ],
          config: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        });

        const textResult = response.text;
        const parsed = JSON.parse(textResult);
        detections = parsed.detections || parsed || [];
      } catch (err: any) {
        console.error("Gemini API Error / Frame Scan Failure:", err.message);
        return res.status(503).json({ 
          error: "Gemini API is unavailable or failed to process the image frame. " + err.message, 
          detections: [],
          apiUnavailable: true
        });
      }

      res.json({ detections });
    } catch (error: any) {
      console.error("Error scanning frame:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Advanced OCR API endpoint
  app.post("/api/ocr", async (req, res) => {
    try {
      const { imageBase64, engine } = req.body;
      if (!imageBase64) {
        return res.status(400).json({ error: "Missing imageBase64" });
      }

      const base64Data = imageBase64.split(",")[1] || imageBase64;
      const selectedEngine = engine || 'gemini';

      if (selectedEngine === 'paddleocr' || selectedEngine === 'easyocr') {
         return res.json({
           error: `${selectedEngine} requires a Python microservice, which is not currently available in this environment. Please switch to Gemini or Tesseract.`,
           result: null
         });
      }

      if (selectedEngine === 'tesseract') {
         // Using Tesseract.js for basic OCR
         // It supports multiple languages if loaded, we load eng+ara
         const worker = await Tesseract.createWorker(['eng', 'ara']);
         const { data: { text } } = await worker.recognize(`data:image/jpeg;base64,${base64Data}`);
         await worker.terminate();
         
         // Try to intelligently parse tesseract raw text, or just return it
         return res.json({
           engine: 'tesseract',
           result: {
             rawText: text,
             medicineName: "Parsed from text (approximate)",
             company: "Unknown",
             barcode: null,
             batchNumber: null,
             expiry: null
           }
         });
      }

      // Default to Gemini for powerful OCR
      const aiClient = getAI();
      const prompt = `
        Perform highly accurate OCR on this medicine package image.
        Extract the following information regardless of language (English, Arabic, Mixed), 
        text orientation (curved, rotated), or lighting conditions (low light).

        Return a JSON object with this exact structure:
        {
          "medicineName": "Full name including dosage",
          "company": "Manufacturing company",
          "barcode": "Numeric barcode if visible",
          "batchNumber": "Batch or Lot number",
          "expiry": "Expiration date",
          "rawText": "A string containing all recognized text on the box"
        }
        
        If a field cannot be found, return null for that field.
        Only return the JSON object, no markdown formatting.
      `;

      const response = await aiClient.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: [
          prompt,
          {
            inlineData: {
              data: base64Data,
              mimeType: "image/jpeg",
            },
          },
        ],
        config: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      });

      const textResult = response.text;
      let ocrData = null;
      try {
        ocrData = JSON.parse(textResult);
      } catch (e) {
        console.error("Failed to parse Gemini OCR response:", textResult);
      }

      res.json({ engine: 'gemini', result: ocrData });

    } catch (error: any) {
      console.error("Error in OCR:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Product Recognition AI Engine
  const productKnowledgeBase = new Map<string, any>(); // In-memory knowledge base
  
  // Dataset Collection
  const labeledDataset: any[] = []; // In-memory labeled dataset

  app.post("/api/recognize-product", async (req, res) => {
    try {
      const { imageBase64 } = req.body;
      if (!imageBase64) return res.status(400).json({ error: "Missing imageBase64" });
      const base64Data = imageBase64.split(",")[1] || imageBase64;

      let result = null;
      try {
        const aiClient = getAI();
        
        const knownProductsContext = Array.from(productKnowledgeBase.values()).map(p => 
          `Known Product (Learned): ${p.medicineName} by ${p.company} (Barcode: ${p.barcode})`
        ).join("\n");

        const prompt = `
          You are an AI Product Recognition Engine for a pharmacy with active learning.
          Analyze this image of a medicine package or shelf.
          - Pay extreme attention to the text (OCR), looking for active ingredients, exact dosage numbers, and precise brand names.
          - Analyze Logo, Packaging, Color, and Layout.
          - Accurately count the number of distinct packages or blister sheets in view.
          - You should identify multiple different drugs if they exist in the scan, and estimate the quantity for each.
          
          ${knownProductsContext ? "CRITICAL: Here are previously user-corrected known products:\n" + knownProductsContext + "\nIf the image matches any of these, recognize them exactly and output a high confidence (e.g., 0.99) since they have been learned." : ""}

          Return a JSON object containing an array of detected items:
          {
            "items": [
              {
                "medicineName": "Full name including dosage",
                "company": "Manufacturing company",
                "barcode": "Numeric barcode if visible",
                "qty": 2,
                "confidence": 0.85, 
                "reasoning": "How you identified it based on visual features (color, layout, logo, etc.)"
              }
            ]
          }
          
          If you are unsure or the image is ambiguous and it's not in the known products list, output a confidence below 0.80 so we can ask the user to correct it.
          Only return the JSON object, no markdown formatting.
        `;

        const response = await aiClient.models.generateContent({
          model: "gemini-3.1-flash-lite",
          contents: [
            prompt,
            {
              inlineData: {
                data: base64Data,
                mimeType: "image/jpeg",
              },
            },
          ],
          config: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        });

        const textResult = response.text;
        result = JSON.parse(textResult);
      } catch (err: any) {
        console.error("Gemini API Error / Product Recognition Failure:", err.message);
        return res.status(503).json({
          error: "Gemini API is unavailable or failed to process the product recognition. " + err.message,
          result: { items: [] },
          apiUnavailable: true
        });
      }
      
      // Auto-save high confidence detections to dataset
      if (result && result.items && Array.isArray(result.items)) {
        result.items.forEach((item: any) => {
          if (item.confidence >= 0.85) {
             const productKey = `${item.medicineName}-${item.company}`;
             productKnowledgeBase.set(productKey, { ...item, autoLearned: true });
             
             labeledDataset.push({
               timestamp: Date.now(),
               imageSize: base64Data.length,
               label: item.medicineName,
               company: item.company,
               confidence: item.confidence,
               source: 'auto_high_confidence'
             });
          }
        });
      }

      res.json({ result });
    } catch (error: any) {
      console.error("Error in product recognition:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Learn endpoint
  app.post("/api/learn-product", (req, res) => {
    const { items, imageBase64 } = req.body;
    let base64Data = "";
    if (imageBase64) {
      base64Data = imageBase64.split(",")[1] || imageBase64;
    }
    
    if (items && Array.isArray(items)) {
      items.forEach((item: any) => {
        const { medicineName, company, barcode } = item;
        const productKey = `${medicineName}-${company}`;
        productKnowledgeBase.set(productKey, { medicineName, company, barcode, autoLearned: false });
        console.log("Learned new product:", productKey);
        
        labeledDataset.push({
          timestamp: Date.now(),
          imageSize: base64Data.length,
          label: medicineName,
          company: company,
          confidence: 1.0,
          source: 'user_correction'
        });
      });
    }
    
    res.json({ success: true, message: "Learned successfully" });
  });

  // Roboflow Upload Proxy
  app.post("/api/roboflow/upload", async (req, res) => {
    try {
      const { imageBase64, projectName, apiKey } = req.body;
      if (!imageBase64 || !projectName) {
        return res.status(400).json({ error: "Missing imageBase64 or projectName" });
      }
      
      const roboflowApiKey = apiKey || process.env.ROBOFLOW_API_KEY;
      if (!roboflowApiKey) {
        return res.status(400).json({ error: "Roboflow API key is missing" });
      }
      
      // Roboflow expects the image data in the request body as base64 or multipart
      // For simplicity, we proxy the request
      const uploadResponse = await fetch(`https://api.roboflow.com/dataset/${projectName}/upload?api_key=${roboflowApiKey}&name=image.jpg`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: imageBase64 
      });
      
      if (!uploadResponse.ok) {
         throw new Error(`Roboflow API returned ${uploadResponse.status}: ${await uploadResponse.text()}`);
      }
      
      const result = await uploadResponse.json();
      res.json(result);
      
    } catch (error: any) {
      console.error("Error in Roboflow upload:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", env: process.env.NODE_ENV || "development" });
  });

  // Reporting endpoints
  app.get("/api/reports/dataset", (req, res) => {
    res.json({ dataset: labeledDataset, knowledgeBase: Array.from(productKnowledgeBase.values()) });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    console.log("Starting Vite in development mode...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite middleware mounted.");
  } else {
    console.log("Starting in production mode...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // Express 4 uses '*'
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
