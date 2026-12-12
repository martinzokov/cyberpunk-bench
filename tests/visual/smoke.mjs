import fs from "node:fs/promises";
import { chromium } from "playwright";

const targetUrl = process.env.CYBERPUNK_BENCH_URL ?? "http://localhost:4173/";
// Add each model's id here as its app lands in apps/.
const models = [
  "opus-5.5",
  "gpt-6",
  "gpt-6-sol",
  "sonnet-5.5",
  "haiku-5.5",
  "gpt-6.1-sol",
  "gpt-6.1-terra",
  "gpt-6.3-astra",
];
const viewports = [
  { name: "desktop", width: 1440, height: 960 },
  { name: "mobile", width: 390, height: 844 },
];

await fs.mkdir("tests/visual", { recursive: true });

const browser = await chromium.launch({ headless: true });
const failures = [];

try {
  for (const viewport of viewports) {
    for (const model of models) {
      // A fresh page per model. Each scene holds a live WebGL context and the
      // browser caps how many may exist at once, so reusing one page across
      // every model starves whichever ones come last.
      const page = await browser.newPage({ viewport });
      const pageErrors = [];
      page.on("pageerror", (error) => pageErrors.push(String(error)));

      const modelUrl = new URL(targetUrl);
      modelUrl.searchParams.set("model", model);
      // Not networkidle: these scenes animate continuously and the analytics
      // beacon never resolves locally, so the network never goes quiet. The
      // canvas wait below is the real readiness check.
      await page.goto(modelUrl.toString(), { waitUntil: "domcontentloaded" });

      const selectedModel = new URL(page.url()).searchParams.get("model");
      if (selectedModel !== model) {
        failures.push(
          `${viewport.name} ${model}: expected URL model=${model}, got ${selectedModel}`
        );
      }

      // The model app runs in its own document, so reach through the frame.
      const frame = page.frameLocator("[data-scene-stage] iframe");
      await frame.locator("canvas").first().waitFor({ timeout: 40_000 });
      await page.waitForTimeout(2500);

      const canvas = await page
        .frames()
        .find((candidate) => candidate.url().includes(`/models/${model}/`))
        ?.evaluate(() => {
          const element = document.querySelector("canvas");
          if (!element) {
            return null;
          }
          const context =
            element.getContext("webgl2") ?? element.getContext("webgl");
          return {
            width: element.width,
            height: element.height,
            hasContext: Boolean(context),
          };
        });

      if (!canvas) {
        failures.push(
          `${viewport.name} ${model}: no canvas in the model frame`
        );
      } else if (
        !(canvas.hasContext && canvas.width > 0 && canvas.height > 0)
      ) {
        failures.push(
          `${viewport.name} ${model}: unusable canvas ${JSON.stringify(canvas)}`
        );
      }

      if (pageErrors.length > 0) {
        failures.push(`${viewport.name} ${model}: ${pageErrors.join(" | ")}`);
      }

      await page.screenshot({
        path: `tests/visual/${viewport.name}-${model}.png`,
      });
      console.log(
        `${viewport.name} ${model}: canvas ${canvas?.width}x${canvas?.height}, errors ${pageErrors.length}`
      );
      await page.close();
    }
  }
} finally {
  await browser.close();
}

if (failures.length > 0) {
  console.error(`\n${failures.length} failure(s):`);
  for (const failure of failures) {
    console.error(`  - ${failure}`);
  }
  process.exitCode = 1;
}
