"use strict";
// Listens to the room events CyTube already sends to its own page, and passes
// them to the background script. It never sends anything to the room.

let lastMedia = null; // the last changeMedia
let lastUpdate = null; // the newest position, from either event
let hooked = false;

function copy(data) {
  // Take a plain copy, so no live page objects are used by the extension.
  return JSON.parse(window.wrappedJSObject.JSON.stringify(data));
}

function send(message) {
  browser.runtime.sendMessage(message).catch(() => {});
}

function hook() {
  const socket = window.wrappedJSObject.socket;
  // CyTube starts with a placeholder socket that has no "on".
  if (!socket || typeof socket.on !== "function") return false;

  socket.on("changeMedia", exportFunction((data) => {
    lastMedia = copy(data);
    lastUpdate = {
      currentTime: lastMedia.currentTime,
      paused: lastMedia.paused,
      at: Date.now()
    };
    send({ type: "media", media: lastMedia, update: lastUpdate });
  }, window));

  socket.on("mediaUpdate", exportFunction((data) => {
    const { currentTime, paused } = copy(data);
    lastUpdate = { currentTime, paused, at: Date.now() };
    send({ type: "update", update: lastUpdate });
  }, window));

  return true;
}

const timer = setInterval(() => {
  hooked = hook();
  if (hooked) clearInterval(timer);
}, 50);

browser.runtime.onMessage.addListener((message) => {
  if (message.type === "getRoom") {
    return Promise.resolve({ media: lastMedia, update: lastUpdate });
  }
});
