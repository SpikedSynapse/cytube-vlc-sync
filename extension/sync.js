"use strict";
// The decisions, with no browser or network code, so they can be tested alone.

const MAX_DRIFT = 2; // seconds VLC may be off before it is moved
const LOAD_GRACE = 10000; // ms VLC gets to open a video
const SEEK_WAIT = 4000; // ms to let VLC settle after a jump
const SEEK_WAIT_MAX = 30000;
const ROOM_LOST = 30000; // ms without news from the room
// Shown in VLC while the room plays something VLC can't.
const BUMPER = "https://raw.githubusercontent.com/SpikedSynapse/cytube-vlc-sync/main/media/bumper.mp4";

/** The link VLC can open for a CyTube item, or null if there isn't one. */
function mediaUrl(media) {
  let link = null;
  if (media.type === "fi" || media.type === "hl") {
    link = media.id;
  } else if (media.type === "cm") {
    const direct = (media.meta && media.meta.direct) || {};
    const best = Object.keys(direct)
      .filter((q) => direct[q] && direct[q].length)
      .sort((a, b) => Number(b) - Number(a))[0];
    link = best ? direct[best][0].link : null;
  }
  // Room members choose these links, so allow web links only. VLC would also
  // open things like file:// and vlc://.
  try {
    const url = new URL(link);
    return /^https?:$/.test(url.protocol) ? url.href : null;
  } catch (e) {
    return null;
  }
}

function makeRoom(media, update) {
  const seconds = Number(media.seconds) || 0;
  return {
    title: String(media.title || "Untitled"),
    url: mediaUrl(media),
    seconds,
    live: media.type === "hl" || seconds <= 0,
    update
  };
}

/** Where the room is now, in seconds. Negative means CyTube's short lead-in. */
function roomTime(update, now) {
  return update.currentTime + (update.paused ? 0 : (now - update.at) / 1000);
}

function newMemory() {
  return { url: null, loadedAt: 0, fresh: false, seekAt: 0, seekWait: SEEK_WAIT };
}

/** Did the room itself jump, rather than play on as expected? */
function roomJumped(before, after) {
  return Math.abs(roomTime(before, after.at) - after.currentTime) > MAX_DRIFT;
}

/**
 * Compare the room with VLC's status and pick the commands to send.
 * Updates memory, and returns { commands, level, message, inVlc }.
 * inVlc is false when this video has to be watched in the browser.
 */
function decide(room, vlc, memory, now) {
  const result = (level, message, commands = [], inVlc = true) =>
    ({ level, message, commands, inVlc });

  if (!room) {
    return result("wait", "Waiting for the room. If this stays, refresh the CyTube page.", [], false);
  }
  if (!room.url) {
    const showing = memory.url === BUMPER; // already looping from the last item
    memory.url = BUMPER;
    memory.fresh = false;
    return result("warn", "This one isn't a direct file link, so it plays in the browser.",
      showing ? [] : [{ command: "in_play", input: BUMPER, option: "input-repeat=65535" }], false);
  }

  const time = roomTime(room.update, now);
  const ended = !room.live && time >= room.seconds;

  // memory.fresh: the room started an item. If it is the one VLC already has,
  // only load it again when VLC has finished with it.
  const load = memory.url !== room.url || (memory.fresh && vlc.state === "stopped");
  memory.fresh = false;
  if (load) {
    if (ended) return result("wait", "Waiting for the next video.");
    memory.url = room.url;
    memory.loadedAt = now;
    memory.seekAt = 0;
    memory.seekWait = SEEK_WAIT;
    return result("wait", "Opening the video in VLC.",
      [{ command: "in_play", input: room.url }]);
  }

  const opening = now - memory.loadedAt < LOAD_GRACE;
  if (vlc.state === "stopped") {
    if (ended) return result("wait", "Waiting for the next video.");
    if (opening) return result("wait", "Opening the video in VLC.");
    return result("warn", "VLC stopped, or couldn't open this video. Press Resync to try again.", [], false);
  }
  if (!room.live && !(vlc.length > 0) && opening) {
    return result("wait", "Opening the video in VLC.");
  }
  if (!room.live && now - room.update.at > ROOM_LOST) {
    return result("warn", "No news from the room. Check the CyTube tab.");
  }
  if (ended) return result("ok", "Finishing the video.");

  const commands = [];
  const wantPaused = room.update.paused || time < 0;
  if (wantPaused && vlc.state === "playing") commands.push({ command: "pl_forcepause" });
  if (!wantPaused && vlc.state === "paused") commands.push({ command: "pl_forceresume" });

  if (room.live) return result("ok", "Playing live.", commands);

  // VLC reports whole seconds, rounded down, so assume half a second more.
  const target = Math.max(0, time);
  const drift = vlc.time + 0.5 - target;
  if (Math.abs(drift) > MAX_DRIFT) {
    if (now - memory.seekAt >= memory.seekWait) {
      // Jumping again soon after a jump means a slow video: wait longer each time.
      const again = now - memory.seekAt < memory.seekWait + 10000;
      memory.seekWait = again ? Math.min(memory.seekWait * 2, SEEK_WAIT_MAX) : SEEK_WAIT;
      memory.seekAt = now;
      commands.push({ command: "seek", val: Math.round(target) });
    }
    return result("wait", "Catching up with the room.", commands);
  }
  return result("ok", wantPaused ? "In sync. The room is paused." : "In sync.", commands);
}

if (typeof module !== "undefined") {
  module.exports = { BUMPER, mediaUrl, makeRoom, roomTime, roomJumped, newMemory, decide };
}
