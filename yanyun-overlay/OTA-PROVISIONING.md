# Protected Windows overlay OTA release channel (unprovisioned channel)

Target: public `marcusyang-meta/yanyun`, default branch `master`, channel endpoint `https://github.com/marcusyang-meta/yanyun/releases/latest/download/portable-update.json`. As of the read-only check its public GitHub Releases page is empty; reserve Latest for overlay releases when using this endpoint. No repository settings or releases were changed.

## Before enabling (owner-admin)
1. Configure the Actions `portable-release` environment under repository **Settings → Environments**. Choose selected deployment branches and explicitly allow only `master`. Add an authorized human release reviewer (if the sole owner reviews their own dispatch, do not turn on prevention of self-review). Protect the branch / mandatory review for changes to the release workflow, staging helper and manifest signer. Restrict admin bypass if team policy allows. Check https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments.
2. Create a dedicated Ed25519 key on a trusted machine with an authenticated, owner-approved GitHub CLI. Retain a password-encrypted backup outside this checkout in owner-controlled storage. Never print the private key, copy it into chat, write it into a repo, upload it as an artifact, or expose it to PR jobs. Use an already-provisioned key if available. Example of a secure stdin-only flow (not yet performed):
   ```bash
   umask 077
   # Run locally in a private owner-controlled directory; encrypted private backup.
   openssl genpkey -algorithm ED25519 -aes-256-cbc -out overlay-ota-encrypted.pem
   # Derive public key only (Ed25519 OpenSSL public DER suffix = raw 32-byte public key).
   public_key=$(openssl pkey -in overlay-ota-encrypted.pem -pubout -outform DER | tail -c 32 | xxd -p -c 64)
   # Confirm logged in account and permissions with gh auth status before setting.
   gh variable set YANYUN_PORTABLE_OTA_PUBLIC_KEY --repo marcusyang-meta/yanyun --body "$public_key"
   gh variable set YANYUN_PORTABLE_OTA_MANIFEST_URL --repo marcusyang-meta/yanyun --body 'https://github.com/marcusyang-meta/yanyun/releases/latest/download/portable-update.json'
   # Decrypt only into the authenticated CLI's stdin; no decrypted file or display.
   set -o pipefail
   openssl pkey -in overlay-ota-encrypted.pem | gh secret set YANYUN_PORTABLE_OTA_SIGNING_PEM --env portable-release --repo marcusyang-meta/yanyun
   ```
   Verify names/setting scope with `gh variable list --repo marcusyang-meta/yanyun` and `gh secret list --env portable-release --repo marcusyang-meta/yanyun`. GitHub does not return secret values. See https://cli.github.com/manual/gh_secret_set and https://cli.github.com/manual/gh_variable_set.
3. Review the isolated workflow file. Pin it to a reviewed merged master commit after checking the newly added 0.4.7 updater and native Windows CI results. It uses pinned action revisions; updating those pins requires review. No PR job can dispatch the signer; the workflow guard restricts repo and ref, but the GitHub environment restrictions are essential defense against future workflow modifications. Protecting master is essential.
4. Trigger the manually dispatched workflow on master after protected release approval. If 0.4.7 with the channel **disabled** has already been delivered, bump to 0.4.8 across package.json, package lock, Tauri and Cargo versions before doing this. An already-disabled build cannot be remotely bootstrapped without undermining its trust model; the owner must replace it once. If yet to distribute 0.4.7, favor the provisioned 0.4.7 build as the initial manual install instead.
5. The release job checks the exact build artifact hash **from this run**, stable version/tag, target architecture, matching pinned public key, and master commit. It creates an exact tag and draft, attaches and re-downloads both assets, then publishes. If any tag/draft exists on a retry, inspect state rather than blindly replacing or moving it. The signed manifest expiry is 90 days; channel operators must refresh by publishing a later stable version before expiration. If a release is published and public smoke check fails, inspect the existing release; no automatic delete/republish.
6. Perform an authorized disposable Windows test across two real versioned EXEs on a stable extracted directory: launch check, explicit install, new UI launch, signature-invalid rejection, tampered file rejection, and intentional non-starting fixture rollback. Verify the preserved backup and application data. Only then report actual OTA verified.

This draft has not been published, dispatched, or run against GitHub. Local YAML and shell syntax validation can be done without credentials; live GitHub webhook, ACL, environment approval and release assets remain unverified.
