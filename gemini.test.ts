import { describe, it, expect, beforeAll } from "vitest";
import { testGeminiConnection } from "./gemini";

describe("Gemini API Integration", () => {
  it("should verify Gemini API key is configured", () => {
    const apiKey = process.env.GEMINI_API_KEY;
    expect(apiKey).toBeDefined();
    expect(apiKey).not.toBe("");
  });

  it("should test Gemini connection", async () => {
    const connected = await testGeminiConnection();
    expect(connected).toBe(true);
  }, { timeout: 10000 });
});
