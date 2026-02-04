/* cache.js
   In-memory decrypted content cache
   No UI, no Drive, no crypto
   Cleared on lock / logout
*/

const Cache = {};

// --------------------
// INTERNAL STATE
// --------------------
let openFileId = null;
let files = new Map(); // fileId -> { content, dirty }

// --------------------
// FILE OPEN / CLOSE
// --------------------
Cache.openFile = function (fileId, content = "") {
  Log.info("CACHE", "openFile", fileId);
  openFileId = fileId;
  files.set(fileId, {
    content,
    dirty: false
  });
};

Cache.closeFile = function () {
  Log.info("CACHE", "closeFile");
  openFileId = null;
};

// --------------------
// CONTENT ACCESS
// --------------------
Cache.getContent = function (fileId) {
  const entry = files.get(fileId);
  Log.info("CACHE", "getContent", fileId);
  return entry ? entry.content : "";
};

Cache.setContent = function (fileId, content) {
  const entry = files.get(fileId);
  if (!entry) return;
  entry.content = content;
  entry.dirty = true;
  Log.info("CACHE", "setContent", fileId);
};

Cache.isDirty = function (fileId) {
  return files.get(fileId)?.dirty || false;
};

Cache.markClean = function (fileId) {
  if (files.has(fileId)) {
    files.get(fileId).dirty = false;
    Log.info("CACHE", "markClean", fileId);
  }
};

// --------------------
// STATE QUERIES
// --------------------
Cache.getOpenFileId = function () {
  return openFileId;
};

Cache.hasUnsavedChanges = function () {
  for (const entry of files.values()) {
    if (entry.dirty) return true;
  }
  return false;
};

// --------------------
// WIPE (CRITICAL)
// --------------------
Cache.clearAll = function () {
  Log.warn("CACHE", "clearAll");
  openFileId = null;
  files.clear();
};

// --------------------
// BOOT LOG
// --------------------
Log.info("CACHE", "initialized");

// --------------------
// EXPORT
// --------------------
window.Cache = Cache;
