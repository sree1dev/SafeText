/* drive.js
   Google Drive flat-file storage
   No UI, no crypto, no cache
*/

const Drive = {};

// --------------------
// CONFIG
// --------------------
const API_BASE = "https://www.googleapis.com/drive/v3/files";
const UPLOAD_BASE = "https://www.googleapis.com/upload/drive/v3/files";

// --------------------
// INTERNAL STATE
// --------------------
let accessToken = null;

// --------------------
// AUTH
// --------------------
Drive.setAccessToken = function (token) {
  accessToken = token || null;

  if (accessToken) {
    Log.info("DRIVE", "Access token set");
    if (window.Core && Core.setDriveReady) {
      Core.setDriveReady();
      Log.info("DRIVE", "Core marked driveReady");
    }
  }
};

function authHeaders(json = true) {
  if (!accessToken) return null;
  return {
    Authorization: `Bearer ${accessToken}`,
    ...(json ? { "Content-Type": "application/json" } : {})
  };
}

// --------------------
// FIND FILE BY NAME
// --------------------
Drive.findFile = async function (name) {
  if (!accessToken) return null;

  const q = encodeURIComponent(`name='${name}' and trashed=false`);

  const res = await fetch(
    `${API_BASE}?spaces=appDataFolder&q=${q}&fields=files(id,name)`,
    { headers: authHeaders() }
  );

  const data = await res.json();
  return data.files?.[0] || null;
};

// --------------------
// READ FILE
// --------------------
Drive.readFile = async function (fileId) {
  if (!accessToken) return null;

  const res = await fetch(
    `${API_BASE}/${fileId}?alt=media`,
    { headers: authHeaders(false) }
  );
  return res.text();
};

// --------------------
// CREATE FILE
// --------------------
Drive.createFile = async function (name, content) {
  if (!accessToken) return null;

  const metadata = {
    name,
    parents: ["appDataFolder"]
  };

  const boundary = "-------securetext";
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify(metadata) + `\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/octet-stream\r\n\r\n` +
    content + `\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    `${UPLOAD_BASE}?uploadType=multipart`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`
      },
      body
    }
  );

  return res.json();
};

// --------------------
// UPDATE FILE
// --------------------
Drive.updateFile = async function (fileId, content) {
  if (!accessToken) return null;

  const res = await fetch(
    `${UPLOAD_BASE}/${fileId}?uploadType=media`,
    {
      method: "PATCH",
      headers: authHeaders(false),
      body: content
    }
  );

  return res.json();
};

// --------------------
// UPSERT FILE (NAME-BASED)
// --------------------
Drive.writeFileByName = async function (name, content) {
  if (!accessToken) return null;

  const file = await Drive.findFile(name);
  if (file) {
    await Drive.updateFile(file.id, content);
    return file.id;
  } else {
    const created = await Drive.createFile(name, content);
    return created?.id || null;
  }
};

// --------------------
// READ FILE BY NAME
// --------------------
Drive.readFileByName = async function (name) {
  if (!accessToken) return null;

  const file = await Drive.findFile(name);
  if (!file) return null;
  return Drive.readFile(file.id);
};

// --------------------
// EXPORT
// --------------------
window.Drive = Drive;
