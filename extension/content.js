"use strict";
/* global mediaUrl, roomTime */
// Listens to the room events CyTube already sends to its own page, and passes
// them to the background script. It never sends anything to the room.
// It also turns CyTube's own player off while VLC has the video.

const NOTE = "Playing in VLC";

let lastMedia = null; // the last changeMedia
let lastUpdate = null; // the newest position, from either event
let playerOff = false; // should CyTube's player be off?
let removed = false; // did we turn it off?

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
    // CyTube has just loaded this in its player. If VLC will take it, turn
    // that off again right away, before it makes a sound.
    applyPlayer();
    send({ type: "media", media: lastMedia, update: lastUpdate });
  }, window));

  socket.on("mediaUpdate", exportFunction((data) => {
    const { currentTime, paused } = copy(data);
    lastUpdate = { currentTime, paused, at: Date.now() };
    send({ type: "update", update: lastUpdate });
  }, window));

  return true;
}

function applyPlayer() {
  const page = window.wrappedJSObject;
  const box = document.getElementById("ytapiplayer");
  if (!box || !lastMedia) return; // the person removed the video themselves

  // The leader's own player sets the time for the whole room, so leave it on.
  const leading = Boolean(page.CLIENT && page.CLIENT.leader);
  const off = playerOff && !leading && mediaUrl(lastMedia) !== null;

  if (off && page.PLAYER) {
    if (!page.videojs) return; // still loading: try again on the next pass
    try {
      page.PLAYER.destroy();
    } catch (e) {
      console.warn("CyTube VLC Sync: could not close the player cleanly.", e);
    }
    page.PLAYER = false; // the value CyTube itself uses for "no player"
    const note = document.getElementById("ytapiplayer");
    note.textContent = NOTE;
    note.style.cssText =
      "display:flex;align-items:center;justify-content:center;background:#000;color:#ddd;font-size:18px";
    removed = true;
  } else if (!off && removed) {
    removed = false;
    if (box.textContent === NOTE) {
      box.textContent = "";
      box.removeAttribute("style");
    }
    if (page.PLAYER) return; // CyTube already loaded something newer
    const now = Date.now();
    const media = { ...lastMedia, currentTime: roomTime(lastUpdate, now), paused: lastUpdate.paused };
    const pageMedia = page.JSON.parse(JSON.stringify(media));
    page.loadMediaPlayer(pageMedia);
  }
}

const timer = setInterval(() => {
  if (hook()) {
    clearInterval(timer);
    setInterval(applyPlayer, 1000);
  }
}, 50);

browser.runtime.onMessage.addListener((message) => {
  if (message.type === "getRoom") {
    return Promise.resolve({ media: lastMedia, update: lastUpdate });
  }
  if (message.type === "player") {
    playerOff = message.off;
    applyPlayer();
  }
});
