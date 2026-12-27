// Run after PHONE_LOOPBACK=1 npm run build:phone. See README for the pinned fixture.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const html = readFileSync("dist/index.html", "utf8");
assert(html.includes("relay-host.mjs") && html.includes("loopback") && !html.includes("https://controller.plus"),
  "Build with PHONE_LOOPBACK=1 npm run build:phone first");
const sdk = file => pathToFileURL(resolve(process.env.CONTROLLER_PLUS_SDK || "../sdk", file));
const { withControllerTest, waitFor } = await import(sdk("testing/index.mjs"));
const { networkRelay } = await import(sdk("tests/network-relay-fixture.mjs"));
const { WebSocketServer } = createRequire(sdk("package.json"))("ws");
const relay = await networkRelay();
let holdWelcome = true, hellos = 0, peak = 0;
let attempts = 0, modules = 0;

const server = createServer(async (req, res) => {
  const endpoint = holdWelcome ? `ws://127.0.0.1:${server.address().port}/pending` : relay.created.endpoint;
  res.setHeader("Content-Security-Policy", "connect-src 'self' " + new URL(endpoint).origin);
  if (req.url === "/?debug") return res.writeHead(200, { "Content-Type": "text/html" }).end(html);
  if (/^\/controller-plus\/src\/[a-z0-9-]+\.mjs$/.test(req.url)) {
    modules++;
    return res.writeHead(200, { "Content-Type": "text/javascript" }).end(readFileSync("dist" + req.url));
  }
  if (req.method === "POST" && req.url === "/relay/api/rooms") {
    let body = "";
    for await (const chunk of req) body += chunk;
    assert.deepEqual(JSON.parse(body), { game: { id: "saltwake", name: "Saltwake" }, maxPlayers: 1 });
    if (++attempts === 1) return res.writeHead(503).end("{}");
    return res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({
      ...relay.created, endpoint, joinCode: attempts === 2 ? "STALE" : "SAMPLE",
    }));
  }
  res.writeHead(404).end();
});

// Hold welcome after the HTTP response and the host's hello, until a retry arrives.
const pending = new WebSocketServer({ server, path: "/pending" });
pending.on("connection", socket => {
  peak = Math.max(peak, pending.clients.size);
  socket.once("message", data => {
    const frame = JSON.parse(data.toString());
    if (frame.type === "hello" && frame.role === "host") hellos++;
  });
});

try {
  await new Promise(done => server.listen(0, "127.0.0.1", done));
  await withControllerTest({ timeoutMs: 30000 }, async driver => {
    const url = `http://127.0.0.1:${server.address().port}/?debug`;
    let page = await driver.openPage(url);
    // Read the game's existing debug snapshot. All gameplay comes from browser touches.
    const check = expression => page.waitFor(`(() => { const g = window.__saltwake; return ${expression}; })()`,
      { message: expression });
    const click = async text => {
      const button = `[...(document.querySelector("dialog[open]") || document).querySelectorAll("button")]
        .find(b => b.innerText.includes(${JSON.stringify(text)}))`;
      await check(`Boolean(${button})`);
      await page.evaluate(`${button}.click()`);
    };
    await check('g?.phase === "menu"');
    await click("Gioca con il telefono");
    await click("Annulla");
    assert.equal(attempts + modules, 0);
    await click("Gioca con il telefono");
    await click("Connetti con");
    await click("Riprova");
    await waitFor(() => hellos === 1, { message: "first host hello" });
    await click("Annulla");
    await click("Gioca con il telefono");
    await click("Connetti con");
    await waitFor(() => hellos === 2, { message: "retry host hello" });
    for (const socket of pending.clients) {
      socket.send(JSON.stringify({ v: 1, type: "welcome", role: "host", room: relay.created.room, wire: 1 }));
    }
    await check('document.body.innerText.includes("SAMPLE") && !document.querySelector("dialog").textContent.includes("STALE")');
    assert.equal(peak, 1, "cancelled socket overlapped retry");
    await click("Annulla");
    await waitFor(() => pending.clients.size === 0, { timeoutMs: 1000 });

    await click("Gioca con il telefono");
    await click("Connetti con");
    await waitFor(() => hellos === 3, { message: "host hello before pagehide" });
    await page.evaluate('window.dispatchEvent(new Event("pagehide"))');
    await waitFor(() => pending.clients.size === 0, { timeoutMs: 1000, message: "pending socket after pagehide" });
    await check('!document.querySelector("dialog[open]") && !document.querySelector("dialog").textContent.includes("ENTER CODE")');
    assert.equal(attempts, 4);
    assert.deepEqual(await page.errors(), []);
    await page.close();

    holdWelcome = false;
    page = await driver.openPage(url);
    await check('g?.phase === "menu"');
    await click("Gioca con il telefono");
    await click("Connetti con");
    await check('document.body.innerText.includes("SAMPLE")');
    assert.equal(attempts, 5);

    const phone = await driver.openPhone(relay.created.joinURL, { name: "Onda", orientation: "landscape" });
    const seat = await phone.ready();
    const tap = async id => {
      await waitFor(async () => (await phone.controls()).some(c => c.id === id), { message: id });
      await phone.tap(id);
    };
    await tap("free");
    await check('g.phase === "playing" && g.mode === "free"');
    await tap("face.south");
    await check("g.netsThrown === 1");
    await tap("face.north");
    await check("g.boat.sonarCd > 0");
    await phone.stick(1, 0);
    await phone.press("face.east");
    await check("g.boat.boosting && g.distance > 5");
    await phone.disconnect();
    await check('g.phase === "paused" && !g.input.phone.x && !g.input.phone.y && !g.input.boostHeld()');
    const score = await page.evaluate("window.__saltwake.score");
    await phone.release();
    assert.equal((await phone.reconnect()).playerId, seat.playerId);
    await check('document.body.innerText.includes("Connesso")');
    assert.equal(await page.evaluate("window.__saltwake.score"), score);
    await tap("resume");
    await check('g.phase === "playing" && !g.boat.boosting && !g.input.phone.x');
    await tap("menu.select");
    await check('g.phase === "journal"');
    await tap("back");
    await tap("menu.start");
    await tap("switch");
    await check('g.mode === "challenge" && g.phase === "paused"');
    await tap("restart");
    await check('g.phase === "playing" && g.netsThrown === 0 && g.score === 0');
    await tap("menu.start");
    await tap("exit");
    await check('g.phase === "menu" && document.body.innerText.includes("Gioca con il telefono")');
    assert.deepEqual(await page.errors(), []);
    assert.deepEqual(await phone.errors(), []);
  });
  console.log("Phone controls passed");
} finally {
  for (const socket of pending.clients) socket.terminate();
  pending.close();
  server.closeAllConnections();
  server.close();
  await relay.close();
}
