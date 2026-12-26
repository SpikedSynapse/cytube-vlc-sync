"use strict";
// Run with: node --test
const test = require("node:test");
const assert = require("node:assert");
const { BUMPER, mediaUrl, makeRoom, newMemory, decide, roomJumped } = require("../extension/sync.js");

const URL_A = "https://example.com/a.mp4";
const T = 1e9;
const room = (update = {}, media = {}) => makeRoom(
  { type: "fi", id: URL_A, seconds: 600, title: "A", ...media },
  { currentTime: 100, paused: false, at: T, ...update });
const loaded = (extra = {}) => ({ ...newMemory(), url: URL_A, loadedAt: T - 60000, ...extra });
const vlc = (extra = {}) => ({ state: "playing", time: 100, length: 600, ...extra });
const names = (plan) => plan.commands.map((c) => c.command);

test("only web links reach VLC", () => {
  assert.equal(mediaUrl({ type: "fi", id: URL_A }), URL_A);
  for (const id of ["file:///etc/passwd", "vlc://quit", "nonsense"]) {
    assert.equal(mediaUrl({ type: "fi", id }), null);
  }
  assert.equal(mediaUrl({ type: "yt", id: "abc" }), null);
});

test("custom media uses the best quality", () => {
  const direct = { 480: [{ link: "https://e.com/480.mp4" }], 1080: [{ link: "https://e.com/1080.mp4" }] };
  assert.equal(mediaUrl({ type: "cm", id: "x", meta: { direct } }), "https://e.com/1080.mp4");
});

test("a new video is loaded once", () => {
  const memory = newMemory();
  assert.deepEqual(decide(room(), vlc({ state: "stopped" }), memory, T).commands,
    [{ command: "in_play", input: URL_A }]);
  assert.deepEqual(names(decide(room(), vlc({ state: "stopped" }), memory, T + 1000)), []);
});

test("the same video is loaded again only after VLC finished it", () => {
  assert.deepEqual(names(decide(room(), vlc(), loaded({ fresh: true }), T)), []);
  assert.deepEqual(names(decide(room(), vlc({ state: "stopped" }), loaded({ fresh: true }), T)), ["in_play"]);
});

test("in sync means no commands", () => {
  const plan = decide(room(), vlc({ time: 101 }), loaded(), T + 1000);
  assert.deepEqual([plan.level, plan.commands], ["ok", []]);
});

test("play and pause follow the room", () => {
  assert.deepEqual(names(decide(room({ paused: true }), vlc(), loaded(), T)), ["pl_forcepause"]);
  assert.deepEqual(names(decide(room(), vlc({ state: "paused" }), loaded(), T)), ["pl_forceresume"]);
});

test("VLC holds at the start during the lead-in", () => {
  const lead = room({ currentTime: -3, paused: true });
  assert.deepEqual(names(decide(lead, vlc({ time: 0 }), loaded(), T)), ["pl_forcepause"]);
  assert.deepEqual(names(decide(lead, vlc({ time: 0, state: "paused" }), loaded(), T)), []);
});

test("drift is fixed, with a growing wait between jumps", () => {
  const memory = loaded();
  assert.deepEqual(decide(room(), vlc({ time: 50 }), memory, T).commands, [{ command: "seek", val: 100 }]);
  assert.deepEqual(names(decide(room(), vlc({ time: 50 }), memory, T + 3000)), []);
  assert.deepEqual(names(decide(room(), vlc({ time: 50 }), memory, T + 4000)), ["seek"]);
  assert.deepEqual(names(decide(room(), vlc({ time: 50 }), memory, T + 9000)), []);
  assert.deepEqual(names(decide(room(), vlc({ time: 50 }), memory, T + 12000)), ["seek"]);
});

test("a stopped VLC is not restarted in a loop", () => {
  const plan = decide(room(), vlc({ state: "stopped" }), loaded(), T);
  assert.deepEqual([plan.level, plan.commands], ["warn", []]);
});

test("an embed loops the bumper once, until the next file", () => {
  const embed = room({}, { type: "yt", id: "abc" });
  const memory = loaded();
  const [command] = decide(embed, vlc(), memory, T).commands;
  assert.deepEqual([command.command, command.input], ["in_play", BUMPER]);
  assert.match(command.option, /^input-repeat=/);
  assert.deepEqual(names(decide(embed, vlc(), memory, T)), []);
  assert.deepEqual(decide(room(), vlc(), memory, T).commands, [{ command: "in_play", input: URL_A }]);
});

test("live streams are never moved", () => {
  const live = room({}, { type: "hl", seconds: 0 });
  assert.deepEqual(names(decide(live, vlc({ time: 5, length: 0 }), loaded(), T)), []);
});

test("a silent room stops the steering", () => {
  assert.deepEqual(names(decide(room(), vlc({ time: 5 }), loaded(), T + 31000)), []);
});

test("a jump by the room is noticed", () => {
  const before = { currentTime: 100, paused: false, at: T };
  assert.equal(roomJumped(before, { currentTime: 105, paused: false, at: T + 5000 }), false);
  assert.equal(roomJumped(before, { currentTime: 300, paused: false, at: T + 5000 }), true);
});

test("the browser player is only off while VLC has the video", () => {
  assert.equal(decide(room(), vlc(), loaded(), T).inVlc, true);
  assert.equal(decide(null, vlc(), loaded(), T).inVlc, false);
  assert.equal(decide(room({}, { type: "yt", id: "abc" }), vlc(), loaded(), T).inVlc, false);
  assert.equal(decide(room(), vlc({ state: "stopped" }), loaded(), T).inVlc, false);
});
