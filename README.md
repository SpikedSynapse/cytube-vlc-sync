# cytube-vlc-sync

Firefox extension that keeps VLC in sync with a CyTube room.

Some videos play silently, or not at all, in the browser. VLC can usually play them. The idea is to watch in VLC while the CyTube chat stays open in Firefox.

**Status: early days.** The extension isn't written yet. The VLC setup below works now.

## What version one will do

- [ ] Load the video in VLC when the room changes video
- [ ] Play and pause VLC along with the room
- [ ] Jump VLC back in line if it drifts more than a couple of seconds

It will only work for videos that are direct file links, not embeds like YouTube.

## Set up VLC

This turns on VLC's built-in web remote, which the extension will use to control it. Tested on Linux Mint.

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

## License

[MIT](LICENSE)
