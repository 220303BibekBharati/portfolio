#!/usr/bin/env node
/**
 * Generates the secrets for the owner login of /resources/admin.
 * Run on YOUR computer:   node tools/setup-2fa.mjs
 * Nothing is saved or sent anywhere — copy the values into Cloudflare, then close the terminal.
 */
import { webcrypto as crypto } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32(bytes) {
    let bits = 0, value = 0, out = '';
    for (const b of bytes) {
        value = (value << 8) | b;
        bits += 8;
        while (bits >= 5) {
            out += ALPHABET[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }
    if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
    return out;
}

function randomString(length, chars) {
    const out = [];
    const limit = 256 - (256 % chars.length); // avoid modulo bias
    while (out.length < length) {
        for (const b of crypto.getRandomValues(new Uint8Array(length * 2))) {
            if (b < limit && out.length < length) out.push(chars[b % chars.length]);
        }
    }
    return out.join('');
}

async function totpNow(keyBytes) {
    const counter = Math.floor(Date.now() / 1000 / 30);
    const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const msg = new ArrayBuffer(8);
    const view = new DataView(msg);
    view.setUint32(0, Math.floor(counter / 2 ** 32));
    view.setUint32(4, counter >>> 0);
    const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg));
    const off = h[h.length - 1] & 15;
    const bin = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
    return String(bin % 1e6).padStart(6, '0');
}

const totpKey = crypto.getRandomValues(new Uint8Array(20)); // 160-bit, RFC 4226 recommended size
const totpSecret = base32(totpKey);
const sessionSecret = randomString(48, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789');
const password = randomString(24, 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#%^*-_+=');

const grouped = totpSecret.match(/.{1,4}/g).join(' ');

console.log(`
================  OWNER LOGIN SETUP  ================

1) AUTHENTICATOR APP  (Google Authenticator, Microsoft Authenticator, Authy, 1Password…)
   Add account -> "Enter a setup key" (time-based):
     Account name : Bibek Bharati Resources
     Key          : ${grouped}

   Never paste this key into a website or QR generator.

   Check: your app should now show ${await totpNow(totpKey)} (changes every 30 s).

2) CLOUDFLARE  ->  Workers & Pages -> bibekweb -> Settings -> Variables and Secrets
   Add each as type "Secret" (Production):

     OWNER_TOTP_SECRET  = ${totpSecret}
     SESSION_SECRET     = ${sessionSecret}

   Password: keep your current RESOURCES_PASSWORD if it is 12+ characters,
   or replace it with this strong one (save it in a password manager):

     RESOURCES_PASSWORD = ${password}

3) Redeploy, then sign in at /resources/admin/ with password + 6-digit code.

Keep the setup key somewhere safe (password manager). If you lose your phone,
run this script again and replace OWNER_TOTP_SECRET in Cloudflare.
=====================================================
`);
