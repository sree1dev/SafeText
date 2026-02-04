/* crypto.js
   Pure cryptography utilities
   No UI, no Drive, no persistence
*/

const CryptoUtil = {};

// --------------------
// CONSTANTS
// --------------------
const PBKDF2_ITERATIONS = 250_000;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const KEY_LENGTH = 256;

// --------------------
// HELPERS
// --------------------
function bufToBase64(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}

function base64ToBuf(b64) {
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
}

// --------------------
// MDK GENERATION
// --------------------
CryptoUtil.generateMDK = async function () {
  Log.info("CRYPTO", "generateMDK");
  return crypto.subtle.generateKey(
    { name: "AES-GCM", length: KEY_LENGTH },
    true,
    ["encrypt", "decrypt"]
  );
};

// --------------------
// PASSWORD → KEY
// --------------------
async function deriveKeyFromPassword(password, salt) {
  if (!password) throw new Error("Password missing");
  if (!salt) throw new Error("Salt missing");

  const enc = new TextEncoder();

  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256"
    },
    baseKey,
    { name: "AES-GCM", length: KEY_LENGTH },
    false,
    ["encrypt", "decrypt"]
  );
}

// --------------------
// WRAP MDK
// --------------------
CryptoUtil.wrapMDK = async function (mdkKey, password) {
  Log.info("CRYPTO", "wrapMDK:start");

  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const iv   = crypto.getRandomValues(new Uint8Array(IV_LENGTH));

  const wrappingKey = await deriveKeyFromPassword(password, salt);
  const rawMDK = await crypto.subtle.exportKey("raw", mdkKey);

  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    wrappingKey,
    rawMDK
  );

  Log.info("CRYPTO", "wrapMDK:done");

  return {
    salt: bufToBase64(salt),
    iv: bufToBase64(iv),
    data: bufToBase64(ciphertext)
  };
};

// --------------------
// UNWRAP MDK
// --------------------
CryptoUtil.unwrapMDK = async function (vault, password) {
  Log.info("CRYPTO", "unwrapMDK:start");

  if (!vault?.salt || !vault?.iv || !vault?.data) {
    throw new Error("Invalid vault format");
  }

  const salt = base64ToBuf(vault.salt);
  const iv   = base64ToBuf(vault.iv);
  const data = base64ToBuf(vault.data);

  const wrappingKey = await deriveKeyFromPassword(password, salt);

  const rawMDK = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    wrappingKey,
    data
  );

  Log.info("CRYPTO", "unwrapMDK:done");

  return crypto.subtle.importKey(
    "raw",
    rawMDK,
    { name: "AES-GCM", length: KEY_LENGTH },
    true,
    ["encrypt", "decrypt"]
  );
};

// --------------------
// CONTENT ENCRYPT
// --------------------
CryptoUtil.encryptData = async function (plaintext, mdkKey) {
  if (!mdkKey) throw new Error("MDK missing");

  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const enc = new TextEncoder();

  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    mdkKey,
    enc.encode(plaintext)
  );

  return {
    iv: bufToBase64(iv),
    data: bufToBase64(ciphertext)
  };
};

// --------------------
// CONTENT DECRYPT
// --------------------
CryptoUtil.decryptData = async function (payload, mdkKey) {
  if (!payload?.iv || !payload?.data) {
    throw new Error("Invalid encrypted payload");
  }
  if (!mdkKey) throw new Error("MDK missing");

  const iv = base64ToBuf(payload.iv);
  const data = base64ToBuf(payload.data);

  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    mdkKey,
    data
  );

  return new TextDecoder().decode(plaintext);
};

// --------------------
// EXPORT
// --------------------
window.CryptoUtil = CryptoUtil;
