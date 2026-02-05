/* tree.js
   Virtual folder + file system
   Owns index.json structure
   No UI, no Drive, no crypto
*/

const Tree = {};

// --------------------
// INTERNAL STATE
// --------------------
let index = {
  version: 1,

  // INTERNAL SYSTEM ROOT (never shown)
  root: {
    id: "__system_root__",
    type: "folder",
    children: [
      {
        id: "ROOT",
        type: "folder",
        name: "ROOT",
        collapsed: false,
        children: []
      }
    ]
  }
};

// --------------------
// HELPERS
// --------------------
function uid() {
  return crypto.randomUUID();
}

function findNode(node, id) {
  if (!node) return null;
  if (node.id === id) return node;
  if (!node.children) return null;

  for (const child of node.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

function removeNode(parent, id) {
  if (!parent?.children) return;

  parent.children = parent.children.filter(c => c.id !== id);
  for (const child of parent.children) {
    if (child.type === "folder") {
      removeNode(child, id);
    }
  }
}

// --------------------
// LOAD / EXPORT
// --------------------
Tree.loadIndex = function (json) {
  Log.info("TREE", "loadIndex");
  try {
    const parsed = JSON.parse(json);
    if (parsed?.root?.children?.length) {
      index = parsed;
    } else {
      throw new Error("Invalid index format");
    }
  } catch (e) {
    Log.error("TREE", "loadIndex failed", e);
  }
};

Tree.exportIndex = function () {
  Log.info("TREE", "exportIndex");
  return JSON.stringify(index);
};

Tree.getIndex = function () {
  return index;
};

// --------------------
// ROOT ACCESS (IMPORTANT)
// --------------------
Tree.getRootFolder = function () {
  return index.root.children[0]; // the visible ROOT
};

// --------------------
// FOLDER OPS
// --------------------
Tree.createFolder = function (parentId, name) {
  Log.info("TREE", "createFolder", { parentId, name });

  const parent = findNode(index.root, parentId);
  if (!parent || parent.type !== "folder") return null;

  const folder = {
    id: uid(),
    type: "folder",
    name: name.toUpperCase(),
    collapsed: false,
    children: []
  };

  parent.children.push(folder);
  return folder.id;
};

Tree.toggleFolder = function (id) {
  const folder = findNode(index.root, id);
  if (folder && folder.type === "folder") {
    folder.collapsed = !folder.collapsed;
    Log.info("TREE", "toggleFolder", id);
  }
};

Tree.renameFolder = function (id, name) {
  const folder = findNode(index.root, id);
  if (folder && folder.type === "folder") {
    folder.name = name.toUpperCase();
    Log.info("TREE", "renameFolder", id);
  }
};

// --------------------
// FILE OPS
// --------------------
Tree.createFile = function (parentId, name) {
  Log.info("TREE", "createFile", { parentId, name });

  const parent = findNode(index.root, parentId);
  if (!parent || parent.type !== "folder") return null;

  const file = {
    id: uid(),
    type: "file",
    name,
    blobId: uid()
  };

  parent.children.push(file);
  return file.id;
};

Tree.renameFile = function (id, name) {
  const file = findNode(index.root, id);
  if (file && file.type === "file") {
    file.name = name;
    Log.info("TREE", "renameFile", id);
  }
};

// --------------------
// DELETE
// --------------------
Tree.deleteNode = function (id) {
  if (id === "ROOT") return; // ROOT is immutable
  Log.info("TREE", "deleteNode", id);
  removeNode(index.root, id);
};

// --------------------
// LOOKUPS
// --------------------
Tree.getNode = function (id) {
  return findNode(index.root, id);
};

Tree.listChildren = function (folderId) {
  const folder = findNode(index.root, folderId);
  return folder?.children || [];
};

// --------------------
// BOOT LOG
// --------------------
Log.info("TREE", "initialized");

// --------------------
// EXPORT
// --------------------
window.Tree = Tree;
