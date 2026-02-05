/* core.js
   FINAL APP ORCHESTRATOR
   Owns lock, jail, MDK lifecycle, save, logout
*/

// --------------------
// CONFIG
// --------------------
const VAULT_FILE = "vault.json";
const INDEX_FILE = "index.json";
const JAIL_DURATION_MS = 10 * 60 * 1000;

// TEMP ONLY
const TEMP_PASSWORD = "test";

// idle-commit config
const IDLE_COMMIT_MS = 1000;

// --------------------
// CORE STATE
// --------------------
const Core = {
  locked: true,
  failCount: 0,
  jailedUntil: 0,
  mdk: null,
  saving: false,
  driveReady: false,
  bootstrapped: false,

  idleTimer: null
};

// --------------------
// TIME HELPERS
// --------------------
function now() {
  return Date.now();
}

function isJailed() {
  return Core.jailedUntil && now() < Core.jailedUntil;
}

function jail() {
  Core.jailedUntil = now() + JAIL_DURATION_MS;
}

function clearJailIfExpired() {
  if (Core.jailedUntil && now() >= Core.jailedUntil) {
    Core.jailedUntil = 0;
    return true;
  }
  return false;
}

function wipeSecrets() {
  Core.mdk = null;
  Cache.clearAll();
  Core.bootstrapped = false;
}

// --------------------
// PASSWORD INPUT (INSTANT + IDLE)
// --------------------
Core.checkPasswordProgress = function (input) {
  if (isJailed()) return { status: "JAILED" };

  // 🔑 instant success on exact match
  if (input === TEMP_PASSWORD) {
    clearTimeout(Core.idleTimer);
    Core.failCount = 0;
    Core.jailedUntil = 0;
    Core.onUnlockSuccess();
    return { status: "SUCCESS" };
  }

  // otherwise use idle-commit
  clearTimeout(Core.idleTimer);

  Core.idleTimer = setTimeout(() => {
    commitPasswordAttempt(input);
  }, IDLE_COMMIT_MS);

  return { status: "PROGRESS" };
};

function commitPasswordAttempt(input) {
  if (isJailed()) return;

  // ignore if unlocked meanwhile
  if (!Core.locked) return;

  // wrong attempt
  Core.failCount++;

  if (Core.failCount % 4 === 0) {
    jail();
  }

  // clear silently
  if (window.UI && UI.clearPasswordInput) {
    UI.clearPasswordInput();
  }
}

Core.isJailReleased = function () {
  return clearJailIfExpired();
};

// --------------------
// DRIVE AUTH HOOK
// --------------------
Core.setDriveReady = function () {
  Core.driveReady = true;
};

// --------------------
// BOOTSTRAP (LOCAL ONLY)
// --------------------
function bootstrapLocalTree() {
  if (Core.bootstrapped) return;

  const root = Tree.getIndex().root;

  if (root.children.length === 0) {
    const folderId = Tree.createFolder("root", "PROJECT");
    const fileId = Tree.createFile(folderId, "draft.txt");
    Cache.openFile(fileId, "");
  }

  Core.bootstrapped = true;
}

// --------------------
// UNLOCK FLOW
// --------------------
Core.onUnlockSuccess = async function () {
  if (!Core.locked) return;

  Core.locked = false;

  if (!Core.driveReady) {
    bootstrapLocalTree();
    return;
  }

  let vaultText = await Drive.readFileByName(VAULT_FILE);

  if (!vaultText) {
    const mdk = await CryptoUtil.generateMDK();
    const wrapped = await CryptoUtil.wrapMDK(mdk, TEMP_PASSWORD);
    await Drive.writeFileByName(VAULT_FILE, JSON.stringify(wrapped));
    Core.mdk = mdk;

    await Drive.writeFileByName(INDEX_FILE, Tree.exportIndex());
  } else {
    const vault = JSON.parse(vaultText);
    Core.mdk = await CryptoUtil.unwrapMDK(vault, TEMP_PASSWORD);
  }

  const indexText = await Drive.readFileByName(INDEX_FILE);
  if (indexText) Tree.loadIndex(indexText);

  bootstrapLocalTree();
};

// --------------------
// SAVE FLOW
// --------------------
Core.saveAll = async function () {
  if (Core.saving || Core.locked || !Core.driveReady) return;
  Core.saving = true;

  const openId = Cache.getOpenFileId();
  if (openId && Cache.isDirty(openId)) {
    const node = Tree.getNode(openId);
    const plaintext = Cache.getContent(openId);
    const encrypted = await CryptoUtil.encryptData(plaintext, Core.mdk);
    await Drive.writeFileByName(node.blobId, JSON.stringify(encrypted));
    Cache.markClean(openId);
  }

  await Drive.writeFileByName(INDEX_FILE, Tree.exportIndex());
  Core.saving = false;
};

// --------------------
// LOGOUT
// --------------------
Core.logout = async function () {
  if (Core.locked) return;
  await Core.saveAll();
  wipeSecrets();
  Core.locked = true;
};

// --------------------
// OPEN FILE
// --------------------
Core.openFile = async function (fileId) {
  if (Core.locked) return;

  if (!Core.driveReady) {
    Cache.openFile(fileId, Cache.getContent(fileId) || "");
    return;
  }

  const node = Tree.getNode(fileId);
  if (!node || node.type !== "file") return;

  const blob = await Drive.readFileByName(node.blobId);
  let content = "";

  if (blob) {
    const payload = JSON.parse(blob);
    content = await CryptoUtil.decryptData(payload, Core.mdk);
  }

  Cache.openFile(fileId, content);
};

// --------------------
// EDITOR CHANGE
// --------------------
Core.onEditorChange = function (text) {
  const openId = Cache.getOpenFileId();
  if (!openId) return;
  Cache.setContent(openId, text);
};

// --------------------
// EXPORT
// --------------------
window.Core = Core;
