import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const storageDirectory = await mkdtemp(join(tmpdir(), "atelier-api-test-"));
const portProbe = net.createServer();
await new Promise((resolve, reject) => {
  portProbe.once("error", reject);
  portProbe.listen(0, "127.0.0.1", resolve);
});
const address = portProbe.address();
if (!address || typeof address === "string") {
  throw new Error("Could not choose a test port.");
}
const port = address.port;
await new Promise((resolve) => portProbe.close(resolve));

const server = spawn(
  process.execPath,
  [
    join(root, "node_modules/next/dist/bin/next"),
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port),
  ],
  {
    cwd: root,
    env: { ...process.env, ATELIER_DATA_DIR: storageDirectory },
    stdio: "ignore",
  },
);
const baseUrl = `http://127.0.0.1:${port}`;

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (server.exitCode !== null) {
      throw new Error(`Next.js exited before the smoke test (code ${server.exitCode}).`);
    }
    try {
      await fetch(`${baseUrl}/api/designs`);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error("Next.js did not start in time for the smoke test.");
}

try {
  await waitForServer();

  const invalidResponse = await fetch(`${baseUrl}/api/designs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Broken look",
      garmentColor: "not-a-color",
      fabric: "fleece",
      print: null,
    }),
  });
  assert.equal(invalidResponse.status, 400, "invalid designs should be rejected");

  const savedInput = {
    name: "Smoke-test hoodie",
    garmentColor: "#71806a",
    fabric: "fleece",
    print: {
      dataUrl: "data:image/webp;base64,AAAA",
      name: "sample.webp",
      aspectRatio: 1.4,
      x: 0.02,
      y: -0.01,
      scale: 0.085,
      rotation: 0,
    },
  };
  const createResponse = await fetch(`${baseUrl}/api/designs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(savedInput),
  });
  assert.equal(createResponse.status, 201, "valid designs should be saved");
  const savedDesign = await createResponse.json();
  assert.match(savedDesign.id, /^[0-9a-f-]{36}$/i);
  assert.equal(savedDesign.name, savedInput.name);

  const detailResponse = await fetch(
    `${baseUrl}/api/designs/${encodeURIComponent(savedDesign.id)}`,
  );
  assert.equal(detailResponse.status, 200);
  assert.deepEqual(await detailResponse.json(), savedDesign);

  const listResponse = await fetch(`${baseUrl}/api/designs`);
  assert.equal(listResponse.status, 200);
  const listing = await listResponse.json();
  assert.equal(listing.items.length, 1);
  assert.equal(listing.items[0].hasPrint, true);
  assert.equal(listing.items[0].printName, "sample.webp");
  assert.equal("print" in listing.items[0], false);

  const missingResponse = await fetch(`${baseUrl}/api/designs/not-a-uuid`);
  assert.equal(missingResponse.status, 404);

  console.log("API smoke tests passed.");
} finally {
  server.kill();
  await new Promise((resolve) => {
    if (server.exitCode !== null) {
      resolve();
    } else {
      server.once("exit", resolve);
      setTimeout(resolve, 3_000);
    }
  });
  await rm(storageDirectory, { recursive: true, force: true });
}
