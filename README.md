# cytube-vlc-sync

Firefox extension that keeps VLC in sync with a CyTube room.

Some videos play silently, or not at all, in the browser. VLC can usually play them. The idea is to watch in VLC while the CyTube chat stays open in Firefox.

**[Download the latest version](https://github.com/SpikedSynapse/cytube-vlc-sync/releases/latest)**. Set up VLC first, using the steps below.

**Status: early version.** It has only been used on Linux Mint so far. If something breaks, please [open an issue](https://github.com/SpikedSynapse/cytube-vlc-sync/issues).

## What it does

- Loads the video in VLC when the room changes video
- Plays and pauses VLC along with the room
- Jumps VLC back in line if it drifts more than two seconds
- Turns the video on the CyTube page off while VLC is playing it, and back on for YouTube and other embeds
- Loops a short "watch in browser" bumper in VLC while one of those is on. It loads from this repo

It only works for direct file links, not embeds like YouTube, and only for rooms on cytu.be. It never sends anything to the room, so it can't affect what other people see.

## Set up VLC

This turns on VLC's built-in web remote, which the extension uses to control it. You only do this once.

1. In VLC, go to **Tools > Preferences**.
2. At the bottom left, under **Show settings**, choose **All**.
3. In the list on the left, click **Interface**, then **Main interfaces**.
4. On the right, tick **Web**. It's easy to miss, and it is not the "Lua interpreter" box.
5. Open the arrow next to **Main interfaces** and click **Lua**.
6. Under **Lua HTTP**, type a password. Don't reuse one from another account.
7. Click **Save**.
8. Close VLC completely, then open it again.

## Check that it works

1. Open any video in VLC.
2. In Firefox, go to `http://localhost:8080`.
3. Leave the username blank and enter the password you set.
4. Press pause on that page. The video in VLC should pause.

**Firefox says "Unable to connect"?** Check that VLC is open and **Web** is still ticked (step 4), then restart VLC.

## Install the extension

Do the VLC setup first.

1. In Firefox, open the [latest release](https://github.com/SpikedSynapse/cytube-vlc-sync/releases/latest).
2. Under **Assets**, click the file ending in `.xpi`.
3. If Firefox asks whether to allow the install, choose to continue, then click **Add**.
4. Click the puzzle piece in the Firefox toolbar, then **CyTube VLC Sync**.
5. Type your Lua HTTP password and click **Save and test**. It should say "Connected to VLC."

It stays installed, and Firefox updates it automatically.

## Use it

1. Open VLC.
2. Open your CyTube room in Firefox. If it was already open, refresh the page.
3. Click the extension, then **Sync this room**.

The video on the page is replaced by "Playing in VLC". It comes back when VLC can't play the current item, when VLC is closed, and when you stop syncing. Don't use CyTube's own **Remove Video** button, because then it can't come back until you refresh.

If you are the room's leader, the video on the page stays on, because your player sets the time for everyone. Mute it if you hear it twice.

While syncing, the room is in charge: if you pause or skip in VLC, it goes back to where the room is. Click **Stop syncing** to take over.

If VLC stops or a video won't open, click **Resync** in the extension.

The password is stored in Firefox on your computer, unencrypted. It is only sent to VLC on the same computer.

## Run the tests

`node --test`

## License

[MIT](LICENSE)
