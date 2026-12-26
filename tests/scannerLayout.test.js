import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const readFile = (rel) => fs.readFileSync(path.join(root, rel), "utf8");
const css = () => readFile("src/styles.css");

function ruleBody(source, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(escaped + "\\s*\\{([^}]*)\\}");
  const m = source.match(re);
  return m ? m[1] : null;
}

describe("barcode scanner mobile layout guards", () => {
  it("portals the scanner sheet to document.body", () => {
    const src = readFile("src/components/BarcodeScannerSheet.jsx");
    expect(src).toContain("createPortal");
    expect(src).toMatch(/createPortal\(\s*modal\s*,\s*document\.body\s*\)/);
    expect(src).toContain("scanner-sheet");
  });

  it("uses a responsive qrbox so the scan region fits the visible camera box", () => {
    const src = readFile("src/components/BarcodeScannerSheet.jsx");
    expect(src).toMatch(/qrbox:\s*\(\s*w\s*,\s*h\s*\)\s*=>/);
  });

  it("constrains the scanner sheet to the viewport width", () => {
    const body = ruleBody(css(), ".sheet.scanner-sheet");
    expect(body).toBeTruthy();
    expect(body).toMatch(/max-width:\s*min\(560px,\s*100vw\)/);
    expect(body).toMatch(/box-sizing:\s*border-box/);
    expect(body).toMatch(/overflow-x:\s*hidden/);
    expect(body).toMatch(/max-height:\s*92dvh/);
  });

  it("lets the manual barcode input shrink so Look up is never clipped", () => {
    const row = ruleBody(css(), ".scanner-sheet .manual-barcode-form .inline-input-btn");
    expect(row).toBeTruthy();
    expect(row).toMatch(/display:\s*flex/);
    expect(row).toMatch(/min-width:\s*0/);
    expect(row).toMatch(/width:\s*100%/);

    const input = ruleBody(css(), ".scanner-sheet .manual-barcode-form .inline-input-btn input");
    expect(input).toBeTruthy();
    expect(input).toMatch(/min-width:\s*0/);
    expect(input).toMatch(/flex:\s*1 1 0/);

    const button = ruleBody(css(), ".scanner-sheet .manual-barcode-form .inline-input-btn button");
    expect(button).toBeTruthy();
    expect(button).toMatch(/flex-shrink:\s*0/);
  });

  it("pins the html5-qrcode host to the visible camera box and centers the reticle", () => {
    const source = css();
    const host = ruleBody(source, ".html5-qr-host");
    expect(host).toBeTruthy();
    expect(host).toMatch(/position:\s*absolute\s*!important/);
    expect(host).toMatch(/overflow:\s*hidden/);

    const video = ruleBody(source, ".html5-qr-host video");
    expect(video).toBeTruthy();
    expect(video).toMatch(/height:\s*100%\s*!important/);
    expect(video).toMatch(/object-fit:\s*cover\s*!important/);

    const reticle = ruleBody(source, ".scan-reticle");
    expect(reticle).toBeTruthy();
    expect(reticle).toMatch(/position:\s*absolute/);
    expect(reticle).toMatch(/translate\(-50%,\s*-50%\)/);
  });

  it("bumps the service worker cache to v7 or newer", () => {
    const sw = readFile("public/sw.js");
    const m = sw.match(/CACHE_NAME\s*=\s*"groceryrun-pwa-v(\d+)"/);
    expect(m).toBeTruthy();
    expect(Number(m[1])).toBeGreaterThanOrEqual(7);
  });
});
