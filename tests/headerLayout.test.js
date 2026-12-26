import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const readFile = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

describe("header and modal layering regression guards", () => {
  it("does not render modal-backdrop inside <header> in ListHeader.jsx", () => {
    const src = readFile("src/components/ListHeader.jsx");
    const headerBlockMatch = src.match(/<header[\s\S]*?<\/header>/);
    expect(headerBlockMatch).toBeTruthy();
    expect(headerBlockMatch[0]).not.toContain("modal-backdrop");
    expect(headerBlockMatch[0]).not.toContain("list-picker-sheet");
    expect(src).toContain("createPortal");
  });

  it("portals ShareSheet modal outside the app tree", () => {
    const src = readFile("src/components/ShareSheet.jsx");
    expect(src).toContain("createPortal");
    expect(src).toContain('aria-modal="true"');
  });

  it("keeps .app-header fixed without backdrop-filter for iOS Safari WebKit safety", () => {
    const css = readFile("src/styles.css");
    const headerRule = css.match(/\.app-header\s*\{([^}]*)\}/);
    expect(headerRule).toBeTruthy();
    const body = headerRule[1];
    expect(body).toMatch(/position:\s*fixed/);
    expect(body).toMatch(/top:\s*0/);
    expect(body).not.toMatch(/backdrop-filter/i);

    const modalRule = css.match(/\.modal-backdrop\s*\{([^}]*)\}/);
    const navRule = css.match(/\.bottom-nav\s*\{([^}]*)\}/);
    const getZ = (rule) => Number(rule[1].match(/z-index:\s*(\d+)/)?.[1]);
    expect(getZ(headerRule)).toBeLessThan(getZ(navRule));
    expect(getZ(navRule)).toBeLessThan(getZ(modalRule));
  });

  it("uses overflow-x: clip instead of hidden on html, body", () => {
    const css = readFile("src/styles.css");
    const rootRule = css.match(/html,\s*body\s*\{([^}]*)\}/);
    expect(rootRule).toBeTruthy();
    expect(rootRule[1]).toContain("overflow-x: clip");
  });

  it("bumps service worker cache to v5 or newer", () => {
    const sw = readFile("public/sw.js");
    const m = sw.match(/CACHE_NAME\s*=\s*"groceryrun-pwa-v(\d+)"/);
    expect(m).toBeTruthy();
    expect(Number(m[1])).toBeGreaterThanOrEqual(5);
  });
});
