/**
 * How old is the "real analyzer payload" that analyzerContract.test.ts renders?
 *
 * WHY THIS EXISTS (2026-12-04). That fixture was captured at v1.56.0 and the
 * engine is 135 minor releases past it: the payload has no `engineVersion`,
 * no `schemaVersion` and no `findingDetails`, so the contract test proves the
 * web app renders what the engine produced in August, not what it produces
 * now. Nothing said so, and nothing would have said so at v1.300 either.
 *
 * The engine's own output carries no version (the API stamps it afterwards),
 * so the capture is recorded beside the fixture, in
 * fixtures/analyzer-output.pdf.meta.json:
 *
 *   - `sha256` ties that record to the bytes of the fixture. Regenerating the
 *     fixture without updating the record fails here; so does editing the
 *     fixture by hand.
 *   - `capturedAtVersion` may lag the current engine by at most
 *     MAX_MINOR_LAG minor releases.
 *   - `knownStale` is the one way past that limit: a dated statement of what
 *     is missing and what must be done, which itself stops working at
 *     `lapsesAtVersion`. It is not a switch to leave on: once the fixture is
 *     fresh again the block must be deleted, and this file fails until it is.
 *
 * TO REGENERATE the fixture, follow the header of analyzerContract.test.ts,
 * then update the record: capturedAtVersion (the version in
 * packages/analyzer/package.json), capturedOn, sha256
 * (`shasum -a 256 apps/web/app/__tests__/fixtures/analyzer-output.pdf.json`),
 * and delete `knownStale`.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";

/** The fixture may be at most this many MINOR releases behind the engine.
 *  Thirty is about a month of this project's releases (v1.160 to v1.191 took
 *  from 2026-10-05 to 2026-12-04, with a quiet October). */
export const MAX_MINOR_LAG = 30;

interface KnownStale {
  acknowledgedOn: string;
  capturedAtVersion: string;
  lapsesAtVersion: string;
  missing: string[];
  mustDo: string;
}

type Verdict =
  | { state: "fresh"; lag: number }
  | { state: "excepted"; lag: number; until: string }
  | { state: "stale"; lag: number; why: string };

function parse(version: string): [number, number, number] {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!m) throw new Error(`"${version}" is not a release version (x.y.z)`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function isBefore(a: string, b: string): boolean {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i]! < y[i]!;
  return false;
}

/** The whole rule, as a function of its inputs so it can be tested apart from
 *  today's files. */
function fixtureAge(
  capturedAt: string,
  engine: string,
  maxMinorLag: number,
  knownStale?: KnownStale,
): Verdict {
  const [cMajor, cMinor] = parse(capturedAt);
  const [eMajor, eMinor] = parse(engine);
  const lag = eMajor === cMajor ? eMinor - cMinor : Number.POSITIVE_INFINITY;

  if (lag <= maxMinorLag) {
    if (knownStale) {
      return {
        state: "stale",
        lag,
        why: "the fixture is fresh, so the knownStale block must be deleted",
      };
    }
    return { state: "fresh", lag };
  }
  if (!knownStale) {
    return {
      state: "stale",
      lag,
      why: `captured at v${capturedAt}; the engine is v${engine}, more than ${maxMinorLag} minor releases later`,
    };
  }
  if (knownStale.capturedAtVersion !== capturedAt) {
    return {
      state: "stale",
      lag,
      why: `the knownStale block is about a v${knownStale.capturedAtVersion} capture, not this one`,
    };
  }
  if (!isBefore(engine, knownStale.lapsesAtVersion)) {
    return {
      state: "stale",
      lag,
      why: `the knownStale exception lapsed at v${knownStale.lapsesAtVersion}: ${knownStale.mustDo}`,
    };
  }
  return { state: "excepted", lag, until: knownStale.lapsesAtVersion };
}

const here = import.meta.dirname;
const fixtureBytes = readFileSync(path.join(here, "fixtures", "analyzer-output.pdf.json"));
const meta = JSON.parse(
  readFileSync(path.join(here, "fixtures", "analyzer-output.pdf.meta.json"), "utf8"),
) as {
  fixture: string;
  capturedAtVersion: string;
  capturedOn: string;
  sha256: string;
  knownStale?: KnownStale;
};
// The engine's version: the analyzer package's own. Read as a file because
// the web app does not (and must not) depend on the analyzer package.
const engineVersion: string = JSON.parse(
  readFileSync(path.resolve(here, "../../../../packages/analyzer/package.json"), "utf8"),
).version;

const STALE: KnownStale = {
  acknowledgedOn: "2026-12-04",
  capturedAtVersion: "1.56.0",
  lapsesAtVersion: "1.200.0",
  missing: [],
  mustDo: "regenerate",
};

describe("the fixture-age rule", () => {
  it("a capture within the limit is fresh, at the edge too", () => {
    expect(fixtureAge("1.191.0", "1.191.1", 30)).toEqual({ state: "fresh", lag: 0 });
    expect(fixtureAge("1.161.4", "1.191.1", 30)).toEqual({ state: "fresh", lag: 30 });
  });

  it("one minor release past the limit is stale", () => {
    expect(fixtureAge("1.160.9", "1.191.0", 30)).toMatchObject({ state: "stale", lag: 31 });
  });

  it("a capture from another major version is stale whatever the minor numbers say", () => {
    expect(fixtureAge("1.191.0", "2.0.0", 30).state).toBe("stale");
  });

  it("a stated exception holds until the version it names, and not at it", () => {
    expect(fixtureAge("1.56.0", "1.199.9", 30, STALE)).toEqual({
      state: "excepted",
      lag: 143,
      until: "1.200.0",
    });
    const lapsed = fixtureAge("1.56.0", "1.200.0", 30, STALE);
    expect(lapsed.state).toBe("stale");
    expect(lapsed).toMatchObject({ why: expect.stringContaining("lapsed at v1.200.0") });
  });

  it("an exception written for one capture does not excuse another", () => {
    expect(fixtureAge("1.60.0", "1.191.1", 30, STALE).state).toBe("stale");
  });

  it("an exception left behind after a regeneration fails until it is deleted", () => {
    const v = fixtureAge("1.191.1", "1.191.1", 30, { ...STALE, capturedAtVersion: "1.191.1" });
    expect(v).toMatchObject({ state: "stale", why: expect.stringContaining("must be deleted") });
  });

  it("refuses a version it cannot read rather than calling it fresh", () => {
    expect(() => fixtureAge("unknown", "1.191.1", 30)).toThrow(/not a release version/);
    expect(() => fixtureAge("1.56.0", "", 30)).toThrow(/not a release version/);
  });
});

describe("analyzer-output.pdf.json, as it is today", () => {
  it("is the file its record describes (regenerating or editing it means updating the record)", () => {
    expect(meta.fixture).toBe("analyzer-output.pdf.json");
    expect(createHash("sha256").update(fixtureBytes).digest("hex")).toBe(meta.sha256);
    expect(meta.capturedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it(`is no more than ${MAX_MINOR_LAG} minor releases behind the engine, or says exactly why not`, () => {
    const verdict = fixtureAge(
      meta.capturedAtVersion,
      engineVersion,
      MAX_MINOR_LAG,
      meta.knownStale,
    );
    expect(verdict.state === "stale" ? verdict.why : "").toBe("");
  });

  it("a known-stale exception says when, what is missing and what to do", () => {
    const k = meta.knownStale;
    if (!k) {
      // No exception: the fixture must then be fresh on its own.
      expect(fixtureAge(meta.capturedAtVersion, engineVersion, MAX_MINOR_LAG).state).toBe("fresh");
      return;
    }
    expect(k.acknowledgedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(k.mustDo.length).toBeGreaterThan(40);
    expect(k.missing.length).toBeGreaterThan(0);
    // It names what the payload really lacks: each listed field is absent.
    const payload = JSON.parse(fixtureBytes.toString("utf8"));
    const text = fixtureBytes.toString("utf8");
    for (const field of k.missing) {
      expect(field in payload, `${field} at the top level`).toBe(false);
      expect(text.includes(`"${field}"`), `${field} anywhere`).toBe(false);
    }
  });
});
