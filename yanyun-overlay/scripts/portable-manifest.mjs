// Signing happens on the release maintainer's trusted machine, with an already provisioned key.
import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
const [mode, ...args] = process.argv.slice(2);
if (mode === 'prepare' && args.length === 4) {
  const [image, version, assetUrl, destination] = args;
  const url = new URL(assetUrl);
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.search
    || (url.port && url.port !== '443')) throw Error('Asset needs a credential-free HTTPS URL');
  if (!/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version)) throw Error('Expected a stable x.y.z release version');
  const bytes = await readFile(image);
  if (bytes.length < 70 || bytes.length > 96 * 1024 * 1024 || bytes.toString('ascii', 0, 2) !== 'MZ') throw Error('Expected the portable Windows EXE, not the ZIP or installer');
  const issuedAt = Math.floor(Date.now() / 1000);
  const payload = JSON.stringify({schema:1, channel:'stable', target:'windows-x86_64',version,
    asset_url:url.href,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,
    issued_at:issuedAt,expires_at:issuedAt + 90 * 24 * 60 * 60});
  await writeFile(destination, payload, {flag:'wx'});
  await writeFile(destination + '.signing-input', Buffer.concat([Buffer.from('YANYUN-PORTABLE-UPDATE-V1\0'),Buffer.from(payload)]),{flag:'wx'});
} else if (mode === 'wrap' && args.length === 3) {
  const [payloadPath, signaturePath, destination] = args;
  const [payload, signature] = await Promise.all([readFile(payloadPath,'utf8'),readFile(signaturePath)]);
  if (signature.length !== 64) throw Error('Expected a binary Ed25519 signature');
  await writeFile(destination,JSON.stringify({payload,signature:signature.toString('hex')}),{flag:'wx'});
} else {
  throw Error('Usage: portable-manifest.mjs prepare <exe> <x.y.z> <https-asset-url> <payload.json> | wrap <payload.json> <signature.bin> <portable-update.json>');
}
