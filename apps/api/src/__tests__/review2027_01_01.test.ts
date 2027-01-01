/** Findings of the whole-app review of 2027-01-01: counting malformed job
 *  addresses, and a verdict that keeps likely failures apart. */
import { afterEach, describe, expect, it, vi } from "vitest";
import express from "express";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { globalLimiter, isAnalyzeJobStatusRequest } from "../middleware/rateLimiter.js";
import { errorHandler } from "../middleware/errorHandler.js";
import analyzeJobRoutes from "../routes/analyzeJob.js";

let server: Server | undefined;
afterEach(() => {
  server?.close();
  vi.restoreAllMocks();
});

describe("a job address that cannot be decoded", () => {
  it("is counted by the global limiter; a real job id still is not", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const app = express();
    app.use(globalLimiter);
    app.use("/api", analyzeJobRoutes);
    app.use(errorHandler);
    server = app.listen(0, "127.0.0.1");
    await new Promise((r) => server!.once("listening", r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/analyze-job`;
    const bad = await fetch(`${base}/%ff`);
    expect(bad.status).toBe(400);
    expect(bad.headers.get("ratelimit-remaining")).not.toBeNull();
    const get = (path: string) => ({ method: "GET", path });
    expect(isAnalyzeJobStatusRequest(get("/api/analyze-job/%ff"))).toBe(false);
    expect(
      isAnalyzeJobStatusRequest(get("/api/analyze-job/0b9c2a52-8f0e-4c59-9a53-0d6f6a7c1e11")),
    ).toBe(true);
  });
});
