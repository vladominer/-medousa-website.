import { describe, expect, it } from "vitest";
import { parseTour } from "@/lib/tours";
import { normalizeRow } from "@/lib/import/core";

describe("3D / virtual tour links", () => {
  it("accepts Matterport and builds the embed link", () => {
    const t = parseTour("https://my.matterport.com/show/?m=SxQL3iGyoDo");
    expect(t?.provider).toBe("Matterport");
    expect(t?.is3d).toBe(true);
    expect(t?.embed).toBe("https://my.matterport.com/show/?m=SxQL3iGyoDo&play=1&qs=1");
  });
  it("turns YouTube and Vimeo links into privacy-friendly embeds", () => {
    expect(parseTour("https://www.youtube.com/watch?v=dQw4w9WgXcQ")?.embed).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0");
    expect(parseTour("https://youtu.be/dQw4w9WgXcQ")?.is3d).toBe(false);
    expect(parseTour("https://vimeo.com/123456789")?.embed).toBe("https://player.vimeo.com/video/123456789?dnt=1");
  });
  it("rejects unknown hosts, http and look-alike domains", () => {
    expect(parseTour("https://evil.example.com/tour")).toBeNull();
    expect(parseTour("http://my.matterport.com/show/?m=SxQL3iGyoDo")).toBeNull();
    expect(parseTour("https://matterport.com.evil.io/show/?m=abc12345")).toBeNull();
    expect(parseTour("javascript:alert(1)")).toBeNull();
    expect(parseTour("not a url")).toBeNull();
  });
  it("is mapped from spreadsheet columns and validated on import", () => {
    const ok = normalizeRow({ mls_number: "A1", virtual_tour_url: "https://my.matterport.com/show/?m=SxQL3iGyoDo" }, { isNew: false });
    expect(ok.values.virtual_tour_url).toBe("https://my.matterport.com/show/?m=SxQL3iGyoDo");
    const bad = normalizeRow({ mls_number: "A1", virtual_tour_url: "https://example.com/x" }, { isNew: false });
    expect(bad.values.virtual_tour_url).toBeUndefined();
    expect(bad.warnings.some((w) => w.field === "virtual_tour_url")).toBe(true);
  });
});
