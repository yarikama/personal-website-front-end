import SHELL from "../../index.html?raw";
import { describe, expect, it } from "vitest";

// Henry finished his M.C.S. at Rice in December 2026. The site said
// "M.C.S. student" and "(Expected Dec.)" in several places that were each
// edited by hand; this keeps any of them from saying it again.
const pages = import.meta.glob(
  ["/src/components/sections/*.tsx", "/src/talks/**/*.tsx", "/src/lib/head.ts"],
  {
    query: "?raw",
    import: "default",
    eager: true,
  },
) as Record<string, string>;
const STILL_STUDYING =
  /\(expected|expected dec|graduating|M\.C\.S\. student|finishing an M\.C\.S|pursuing an M\.C\.S/i;

describe("the site after graduation", () => {
  it.each(Object.entries({ "/index.html": SHELL, ...pages }))(
    "%s does not say the M.C.S. is still under way",
    (_, text) => {
      expect(text).not.toMatch(STILL_STUDYING);
    },
  );

  it("reads every file it means to", () => {
    expect(Object.keys(pages)).toEqual(
      expect.arrayContaining([
        "/src/components/sections/Toolkit.tsx",
        "/src/talks/interview/slides/intro.tsx",
        "/src/lib/head.ts",
      ]),
    );
  });
});
