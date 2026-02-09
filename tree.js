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
  },

  recycleBin: [] // <--- NEW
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

function findParent(node, childId) {
  if (!node?.children) return null;

  for (const child of node.children) {
    if (child.id === childId) return node;
    if (child.type === "folder") {
      const found = findParent(child, childId);
      if (found) return found;
    }
  }
  return null;
}

function removeDirectChild(parent, id) {
  if (!parent?.children) return null;
  const idx = parent.children.findIndex(c => c.id === id);
  if (idx === -1) return null;
  const [removed] = parent.children.splice(idx, 1);
  return removed;
}

// --------------------
// LOAD / EXPORT
// --------------------
Tree.loadIndex = function (json) {
  Log.info("TREE", "loadIndex");
  try {
    const parsed = JSON.parse(json);
    if (parsed?.root?.children?.length) {
      if (!parsed.recycleBin) parsed.recycleBin = [];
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
// ROOT ACCESS
// --------------------
Tree.getRootFolder = function () {
  return index.root.children[0];
};

// --------------------
// RECYCLE BIN ACCESS
// --------------------
Tree.listRecycleBin = function () {
  return index.recycleBin || [];
};

// --------------------
// PARENT LOOKUP
// --------------------
Tree.getParentFolderId = function (id) {
  const parent = findParent(index.root, id);
  if (!parent) return null;
  return parent.id;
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
// DELETE → RECYCLE (SOFT)
// --------------------
Tree.deleteNode = function (id) {
  if (id === "ROOT") return;

  const parent = findParent(index.root, id);
  if (!parent) return;

  const removed = removeDirectChild(parent, id);
  if (!removed) return;

  index.recycleBin.push({
    node: removed,
    originalParentId: parent.id
  });

  Log.info("TREE", "recycled", id);
};

// --------------------
// RESTORE FROM RECYCLE
// --------------------
Tree.restoreFromRecycle = function (nodeId) {
  const idx = index.recycleBin.findIndex(e => e.node.id === nodeId);
  if (idx === -1) return;

  const entry = index.recycleBin.splice(idx, 1)[0];
  const parent = findNode(index.root, entry.originalParentId) || Tree.getRootFolder();

  parent.children.push(entry.node);

  Log.info("TREE", "restored", nodeId);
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
Log.info("TREE", "initialized");
// --------------------

window.Tree = Tree;
