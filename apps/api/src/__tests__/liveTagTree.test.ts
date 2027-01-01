/** What counts as inside the tag tree, and inside a described picture
 *  (red/blue review, 2027-01-01). */
import { describe, it, expect } from "vitest";
import { collectLiveStructRefs, inlineIndirectKids } from "@file-audit/analyzer/qpdfStructTree";

describe("inlineIndirectKids", () => {
  it("reads a list kept as its own object: in an element, an inline one, and a root in the catalog", () => {
    const objects: Record<string, any> = {
      "1 0 R": { "/Type": "/Catalog", "/StructTreeRoot": { "/K": "10 0 R" } },
      "10 0 R": ["2 0 R"],
      "2 0 R": { "/S": "/Document", "/K": [{ "/S": "/Sect", "/K": "11 0 R" }] },
      "11 0 R": ["3 0 R"],
      "3 0 R": { "/S": "/H1", "/K": "12 0 R" },
      "12 0 R": 0,
    };
    inlineIndirectKids(objects);
    const live = collectLiveStructRefs(objects["1 0 R"]["/StructTreeRoot"], objects);
    expect([...live].sort()).toEqual(["2 0 R", "3 0 R"]);
    expect(objects["3 0 R"]["/K"]).toBe(0);
  });

  it("gives a shared list to one element, and ends on lists that loop", () => {
    const objects: Record<string, any> = {
      "1 0 R": { "/S": "/Sect", "/K": "9 0 R" },
      "2 0 R": { "/S": "/Sect", "/K": "9 0 R" },
      "9 0 R": [{ "/S": "/Sect", "/K": "8 0 R" }],
      "8 0 R": [{ "/S": "/Sect", "/K": "9 0 R" }],
    };
    inlineIndirectKids(objects);
    const owners = ["1 0 R", "2 0 R"].filter((r) => Array.isArray(objects[r]["/K"]));
    expect(owners.length).toBeLessThanOrEqual(1);
    for (const r of ["1 0 R", "2 0 R"]) collectLiveStructRefs(objects[r], objects);
  });
});

describe("collectLiveStructRefs with a stop", () => {
  it("reaches an element that also stands outside, and not one that is only inside", () => {
    const objects: Record<string, any> = {
      fig: { "/S": "/Figure", "/Alt": "x", "/K": ["3 0 R", "4 0 R", "1 0 R"] },
      "1 0 R": { "/S": "/Document", "/K": ["2 0 R", "3 0 R"] },
      "3 0 R": { "/S": "/Figure" },
      "4 0 R": { "/S": "/Figure" },
    };
    objects["2 0 R"] = objects["fig"];
    const open = collectLiveStructRefs({ "/K": "1 0 R" }, objects, new Set(), (n) => !!n["/Alt"]);
    expect([...open].sort()).toEqual(["1 0 R", "2 0 R", "3 0 R"]);
  });
});
