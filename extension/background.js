"use strict";
/* global BUMPER, makeRoom, roomJumped, newMemory, decide */

let tabId = null; // the CyTube tab being followed, or null when off
let room = null;
let memory = newMemory();
let status = { level: "off", message: "Off." };
let busy = false;
let failures = 0; // VLC checks failed in a row

class VlcError extends Error {}

async function vlc(params = {}) {
  const { password = "", port = 8080 } = await browser.storage.local.get(["password", "port"]);
  const bytes = new TextEncoder().encode(":" + password); // VLC's username is blank
  const query = new URLSearchParams(params).toString();
  let response;
  try {
    response = await fetch(`http://127.0.0.1:${port}/requests/status.json?${query}`, {
      headers: { Authorization: "Basic " + btoa(String.fromCharCode(...bytes)) },
      credentials: "omit",
      cache: "no-store",
      signal: AbortSignal.timeout(4000)
    });
  } catch (e) {
    throw new VlcError("Can't reach VLC. Is it open, with Web ticked in its settings?");
  }
  if (response.status === 401) throw new VlcError("VLC didn't accept the password.");
  if (response.status === 403) throw new VlcError("Set a Lua HTTP password in VLC first.");
  if (!response.ok) throw new VlcError(`VLC answered with error ${response.status}.`);
  try {
    return await response.json();
  } catch (e) {
    throw new VlcError("Something other than VLC answered. Check the port.");
  }
}

function setStatus(level, message) {
  status = { level, message };
  const badge = { off: "", ok: "ON", wait: "…", warn: "!", error: "!" }[level];
  browser.browserAction.setBadgeText({ text: badge });
  browser.browserAction.setBadgeBackgroundColor({
    color: level === "ok" ? "#2b7a4b" : level === "wait" ? "#5b6470" : "#b3401f"
  });
}

/** Turn CyTube's own player off or on. Repeated each tick, so a page refresh is fine. */
function setPlayerOff(id, off) {
  browser.tabs.sendMessage(id, { type: "player", off }).catch(() => {});
}

async function tick() {
  if (tabId === null || busy) return;
  busy = true;
  const following = tabId;
  try {
    const now = await vlc();
    if (tabId !== following) return;
    const plan = decide(room, now, memory, Date.now());
    failures = 0;
    setStatus(plan.level, plan.message);
    setPlayerOff(following, plan.inVlc);
    for (const command of plan.commands) {
      if (tabId !== following) return;
      await vlc(command);
    }
  } catch (e) {
    if (tabId === following) {
      failures += 1;
      // One missed answer is a hiccup. After that, give the video back.
      if (failures >= 3) setPlayerOff(following, false);
      setStatus("error", e instanceof VlcError ? e.message : "Something went wrong: " + e.message);
    }
  } finally {
    busy = false;
  }
}

async function start(id) {
  const now = await browser.tabs.sendMessage(id, { type: "getRoom" });
  room = now.media ? makeRoom(now.media, now.update) : null;
  memory = newMemory();
  failures = 0;
  tabId = id;
  setStatus("wait", "Connecting to VLC.");
  await tick();
}

function stop() {
  if (tabId !== null) setPlayerOff(tabId, false);
  // Don't leave the bumper looping with nothing to end it.
  if (memory.url === BUMPER) vlc({ command: "pl_stop" }).catch(() => {});
  memory = newMemory();
  tabId = null;
  room = null;
  setStatus("off", "Off.");
}

function onRoomMessage(message) {
  if (message.type === "media") {
    room = makeRoom(message.media, message.update);
    memory.fresh = true;
    memory.seekAt = 0;
  } else if (room) {
    if (roomJumped(room.update, message.update)) memory.seekAt = 0;
    room.update = message.update;
  }
  tick();
}

browser.runtime.onMessage.addListener(async (message, sender) => {
  if (sender.tab && sender.url && !sender.url.startsWith(browser.runtime.getURL(""))) {
    if (sender.tab.id === tabId) onRoomMessage(message);
    return;
  }
  // From the popup.
  if (message.type === "start") await start(message.tabId);
  if (message.type === "stop") stop();
  if (message.type === "resync") {
    memory = newMemory();
    await tick();
  }
  if (message.type === "test") {
    try {
      await vlc();
      return { ok: true };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  }
  return { ...status, tabId, title: room && room.title };
});

browser.tabs.onRemoved.addListener((id) => {
  if (id === tabId) stop();
});

setInterval(tick, 1000);
