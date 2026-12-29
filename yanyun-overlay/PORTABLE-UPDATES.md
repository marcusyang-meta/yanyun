# Windows portable updates

Run `yanyun-code-overlay.exe` from an ordinary user-writable directory. An updater-capable build shows **应用更新 → 检查更新** in the full-size window. The signed channel is checked once when the application opens, and can be checked again manually. Checking never installs. Updates are refused from the Windows temporary directory; extract the ZIP to a stable location before opening the EXE. **下载并重启更新** downloads and verifies an available version, closes the app, replaces the EXE at the same path, then reopens it. No installer, administrator access, service, scheduled task or ZIP extraction is used for OTA. WebView2 remains required for the portable Tauri app itself.

**Until the signed channel is provisioned, the button reports that it is not configured.** There is no unsigned fallback, moving branch, CI artifact, or implied release. A build already distributed without the public key and URL will need one final manual replacement with a channel-configured build.

## One-time release-owner setup

1. Select a distribution origin. For a public GitHub Releases channel, the manifest URL can be `https://github.com/OWNER/REPO/releases/latest/download/portable-update.json`. The EXE needs a release-specific URL on the same HTTPS origin, such as `https://github.com/OWNER/REPO/releases/download/overlay-v0.4.8/yanyun-code-overlay.exe`. A private repo can use a separately authorized public static release origin; never embed a bearer token in the updater or a URL.
2. Provision a dedicated Ed25519 signing key outside the repository. Keep the private half offline or in a restricted release signer; **only** the corresponding 32-byte public key in 64-character hex goes in the GitHub **repository variables** `YANYUN_PORTABLE_OTA_PUBLIC_KEY` and `YANYUN_PORTABLE_OTA_MANIFEST_URL` (the latter holds the manifest URL). Do not use a secret variable for the public key or put the private key in any variable used by the pull-request build. Changing the trust key later requires a separate trusted bootstrap build.
3. Build a Windows portable EXE with both variables set. Build artifact generation and explicit release publication remain separate. Test the first provisioned build against a disposable HTTPS release channel/key, using two different versions and a copy of the EXE folder.

## Each release

Use a strictly increasing stable `x.y.z` version consistent across Cargo, Tauri and package files. Finalize the portable EXE, including any optional Authenticode signature, before signing metadata. On an authorized signing machine with the existing offline key:

```sh
node scripts/portable-manifest.mjs prepare yanyun-code-overlay.exe 0.4.8 https://github.com/OWNER/REPO/releases/download/overlay-v0.4.8/yanyun-code-overlay.exe payload.json
openssl pkeyutl -sign -rawin -inkey /restricted/existing-ed25519-key.pem -in payload.json.signing-input -out signature.bin
node scripts/portable-manifest.mjs wrap payload.json signature.bin portable-update.json
```

Upload the **exact** EXE and manifest together to a draft. Verify their URLs and publish only after authorized approval. Keep the channel's most recent release signed and within its manifest validity period. The app verifies the signature against the compiled-in key, target, channel, freshness and version. It downloads only from the configured HTTPS origin (allowing GitHub's release asset redirects) and verifies size, SHA-256 and the Windows image header before replacing anything.

If the newly launched app does not mount its UI within 45 seconds, the helper attempts to restore the old executable and reopen it. A successful update keeps the last executable in the corresponding `.yanyun-ota-*/previous.exe` directory for manual recovery. If automatic recovery cannot complete, close all copies of the app; the update directory's `update-error.txt` and intact `previous.exe` are available for diagnosis/restoration. The directories can be removed after an update is confirmed and no helper is using them. Application data is not replaced or rolled back. Manual rollback restores an older signed app binary and cannot undo any later data migration; release authors should keep application state backward-compatible.
