"use strict";

const $ = (id) => document.getElementById(id);
let currentTab = null;
let inRoom = false;
let on = false;

function show(state) {
  on = state.tabId !== null;
  const here = state.tabId === currentTab;
  $("toggle").textContent = on ? "Stop syncing" : "Sync this room";
  $("toggle").classList.toggle("on", on);
  $("toggle").disabled = !on && !inRoom;
  $("resync").hidden = !on;
  $("title").hidden = !on || !state.title;
  $("title").textContent = state.title || "";
  if (on) {
    $("message").textContent = state.message + (here ? "" : " (Following another tab.)");
  } else {
    $("message").textContent = inRoom
      ? "VLC will follow this room."
      : "Open a room on cytu.be first, then come back here.";
  }
}

async function send(message) {
  show(await browser.runtime.sendMessage(message));
}

$("toggle").addEventListener("click", () => {
  send(on ? { type: "stop" } : { type: "start", tabId: currentTab });
});
$("resync").addEventListener("click", () => send({ type: "resync" }));

$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  await browser.storage.local.set({
    password: $("password").value,
    port: Number($("port").value)
  });
  $("saved").textContent = "Testing…";
  const test = await browser.runtime.sendMessage({ type: "test" });
  $("saved").textContent = test.ok ? "Connected to VLC." : test.message;
});

(async () => {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  currentTab = tab.id;
  inRoom = await browser.tabs.sendMessage(currentTab, { type: "getRoom" }).then(() => true, () => false);
  const { password, port } = await browser.storage.local.get(["password", "port"]);
  $("password").value = password || "";
  if (port) $("port").value = port;
  $("settings").open = !password;
  await send({ type: "status" });
  setInterval(() => send({ type: "status" }), 1000);
})();
