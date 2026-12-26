# Releasing a new version

Installed copies check `updates.json` in this repo about once a day. A new version reaches people once it is listed there.

1. Raise `version` in `extension/manifest.json`, and push it.
2. Zip the **contents** of the `extension` folder, so `manifest.json` is at the top level:
   `cd extension && zip -r ../cytube-vlc-sync-VERSION.zip .`
3. Upload the zip at <https://addons.mozilla.org/developers/>. Choose **On your own**, not the public store. For an update, open the existing add-on and upload a new version.
4. Download the signed `.xpi` file and name it `cytube-vlc-sync-VERSION.xpi`.
5. Create a GitHub release with the tag `vVERSION` and attach the `.xpi`.
6. Add the version to the `updates` list in `updates.json`, and push it. Do this last, so the file is already there when Firefox asks for it:

```json
{
  "version": "VERSION",
  "update_link": "https://github.com/SpikedSynapse/cytube-vlc-sync/releases/download/vVERSION/cytube-vlc-sync-VERSION.xpi"
}
```

Never change the extension's `id` or `update_url` in the manifest, or installed copies will stop getting updates.
