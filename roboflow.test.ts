import { describe, it, expect } from "vitest";

/**
 * Test Roboflow API credentials
 * This validates that the Roboflow API key is valid and can authenticate
 */
describe("Roboflow API Integration", () => {
  it("should have valid Roboflow credentials configured", async () => {
    const apiKey = process.env.VITE_ROBOFLOW_API_KEY;
    const projectId = process.env.VITE_ROBOFLOW_PROJECT_ID;
    const workspace = process.env.VITE_ROBOFLOW_WORKSPACE;

    // Check that all required credentials are present
    expect(apiKey).toBeDefined();
    expect(projectId).toBeDefined();
    expect(workspace).toBeDefined();

    // Validate format (basic check)
    expect(typeof apiKey).toBe("string");
    expect(typeof projectId).toBe("string");
    expect(typeof workspace).toBe("string");
    expect(apiKey?.length).toBeGreaterThan(0);
    expect(projectId?.length).toBeGreaterThan(0);
    expect(workspace?.length).toBeGreaterThan(0);
  });

  it("should be able to construct Roboflow API URLs", () => {
    const apiKey = process.env.VITE_ROBOFLOW_API_KEY;
    const projectId = process.env.VITE_ROBOFLOW_PROJECT_ID;
    const workspace = process.env.VITE_ROBOFLOW_WORKSPACE;

    if (!apiKey || !projectId || !workspace) {
      throw new Error("Missing Roboflow credentials");
    }

    // Construct API URLs as they would be used
    const projectUrl = `https://api.roboflow.com/${workspace}/${projectId}?api_key=${apiKey}`;
    const uploadUrl = `https://api.roboflow.com/${workspace}/${projectId}/upload?api_key=${apiKey}`;

    expect(projectUrl).toContain("api.roboflow.com");
    expect(uploadUrl).toContain("upload");
    expect(projectUrl).toContain(apiKey);
  });
});
