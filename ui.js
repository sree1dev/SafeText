/* ui.js
   UI ONLY — no crypto, no drive, no persistence
*/

const UI = {};

// --------------------
// DOM
// --------------------
const lockScreen = document.getElementById("lock-screen");
const appScreen  = document.getElementById("app");
const lockInput  = document.getElementById("lock-input");
const lockMsg    = document.getElementById("lock-message");

const treeEl   = document.getElementById("tree");
const editorEl = document.getElementById("editor");
const saveBtn  = document.getElementById("save-btn");
const logoutBtn = document.getElementById("logout-btn");

const addFolderBtn = document.getElementById("add-folder-btn");
const addFileBtn   = document.getElementById("add-file-btn");
const recycleBtn   = document.getElementById("recycle-btn");

const treePanel   = document.getElementById("tree-panel");
const panelResizer = document.getElementById("panel-resizer");

// --------------------
// UI STATE
// --------------------
let unlocking = false;
let selectedNodeId = "ROOT";
let selectedNodeType = "folder";
let deleteArmedId = null;
let showingRecycle = false;

// --------------------
function showLock() {
  lockScreen.classList.add("active");
  appScreen.classList.remove("active");
  lockInput.disabled = false;
  lockInput.value = "";
  lockMsg.classList.add("hidden");
  lockInput.focus();
}

function showApp() {
  lockScreen.classList.remove("active");
  appScreen.classList.add("active");
  renderTree();
}

function showJail() {
  lockInput.disabled = true;
  lockMsg.classList.remove("hidden");
}

UI.clearPasswordInput = () => {
  lockInput.value = "";
};

// --------------------
// TREE / RECYCLE RENDER
// --------------------
function renderTree() {
  treeEl.innerHTML = "";

  if (showingRecycle) {
    renderRecycle();
    return;
  }

  const root = Tree.getRootFolder();
  renderFolder(root, 0);
}

function renderFolder(folder, depth) {
  const row = makeRow(folder, depth, "folder");
  treeEl.appendChild(row);

  if (folder.collapsed) return;

  for (const child of folder.children) {
    if (child.type === "folder") {
      renderFolder(child, depth + 1);
    } else {
      treeEl.appendChild(makeRow(child, depth + 1, "file"));
    }
  }
}

function renderRecycle() {
  const items = Tree.listRecycleBin();

  for (const entry of items) {
    const node = entry.node;
    const div = document.createElement("div");
    div.className = "tree-node";
    div.textContent =
      node.type === "folder"
        ? `🗑 📁 ${node.name}`
        : `🗑 📄 ${node.name}`;

    div.onmousedown = (e) => {
      if (e.button === 1) {
        e.preventDefault();
        Tree.restoreFromRecycle(node.id);
        renderTree();
      }
    };

    treeEl.appendChild(div);
  }
}

function makeRow(node, depth, type) {
  const div = document.createElement("div");
  div.className = `tree-node tree-${type}`;
  div.style.paddingLeft = `${depth * 16}px`;
  div.dataset.id = node.id;

  if (node.id === selectedNodeId) div.classList.add("tree-selected");

  if (type === "folder") {
    const arrow = node.collapsed ? "▶" : "▼";
    div.textContent = `${arrow} 📁 ${node.name}`;
  } else {
    div.textContent = `   📄 ${node.name}`;
  }

  div.onclick = async () => {
    showingRecycle = false;
    selectedNodeId = node.id;
    selectedNodeType = type;
    deleteArmedId = null;

    if (type === "folder") {
      Tree.toggleFolder(node.id);
    } else {
      await Core.openFile(node.id);
      editorEl.textContent = Cache.getContent(node.id);
    }
    renderTree();
  };

  return div;
}

// --------------------
// RECYCLE BUTTON
// --------------------
recycleBtn.onclick = () => {
  showingRecycle = !showingRecycle;
  deleteArmedId = null;
  renderTree();
};

// --------------------
// RENAME (F2)
// --------------------
window.addEventListener("keydown", (e) => {
  if (e.key === "F2") {
    const node = Tree.getNode(selectedNodeId);
    if (!node || selectedNodeId === "ROOT") return;

    const row = [...treeEl.children].find(el => el.dataset.id === selectedNodeId);
    if (!row) return;

    startRename(row, node, node.type);
  }
});

function startRename(row, node, type) {
  const input = document.createElement("input");
  input.value = node.name;
  input.className = "tree-rename-input";

  row.textContent = "";
  row.appendChild(input);
  input.focus();
  input.select();

  input.onkeydown = (e) => {
    if (e.key === "Enter") commitRename();
    if (e.key === "Escape") renderTree();
  };

  input.onblur = commitRename;

  function commitRename() {
    const val = input.value.trim();
    if (!val) return renderTree();

    if (type === "folder") Tree.renameFolder(node.id, val);
    else Tree.renameFile(node.id, val);

    renderTree();
  }
}

// --------------------
// DELETE KEY FLOW (SOFT)
// --------------------
window.addEventListener("keydown", (e) => {
  if (e.key !== "Delete") return;
  if (!selectedNodeId || selectedNodeId === "ROOT") return;

  if (deleteArmedId !== selectedNodeId) {
    deleteArmedId = selectedNodeId;
    alert("Press DELETE again to confirm deletion");
    return;
  }

  Tree.deleteNode(selectedNodeId);
  deleteArmedId = null;
  selectedNodeId = "ROOT";
  selectedNodeType = "folder";
  renderTree();
});

// --------------------
// ADD FOLDER / FILE
// --------------------
function findParentFolder(current, targetId) {
  if (!current.children) return null;
  for (const child of current.children) {
    if (child.id === targetId) return current;
    if (child.type === "folder") {
      const found = findParentFolder(child, targetId);
      if (found) return found;
    }
  }
  return null;
}

function resolveCreationParent() {
  if (selectedNodeType === "folder") return Tree.getNode(selectedNodeId);
  const root = Tree.getIndex().root;
  return findParentFolder(root, selectedNodeId) || Tree.getRootFolder();
}

addFolderBtn.onclick = () => {
  const name = prompt("Folder name");
  if (!name) return;

  const parent = resolveCreationParent();
  if (parent) parent.collapsed = false;

  const id = Tree.createFolder(parent.id, name);
  selectedNodeId = id;
  selectedNodeType = "folder";
  renderTree();
};

addFileBtn.onclick = () => {
  const name = prompt("File name");
  if (!name) return;

  const parent = resolveCreationParent();
  if (parent) parent.collapsed = false;

  const id = Tree.createFile(parent.id, name);
  selectedNodeId = id;
  selectedNodeType = "file";

  Core.openFile(id);
  editorEl.textContent = "";
  renderTree();
};

// --------------------
editorEl.addEventListener("input", () => {
  Core.onEditorChange(editorEl.textContent);
});

saveBtn.onclick = () => Core.saveAll();
logoutBtn.onclick = async () => {
  await Core.logout();
  showLock();
};

lockInput.addEventListener("input", () => {
  if (Core.isJailReleased()) {
    lockInput.disabled = false;
    lockMsg.classList.add("hidden");
  }
  if (lockInput.disabled || unlocking) return;
  if (Core.checkPasswordProgress(lockInput.value).status === "JAILED") showJail();
});

// --------------------
// PANEL RESIZE
// --------------------
let resizing = false;

panelResizer.onmousedown = () => {
  resizing = true;
  document.body.style.cursor = "col-resize";
};

window.onmousemove = (e) => {
  if (!resizing) return;
  const w = Math.min(360, Math.max(180, e.clientX));
  treePanel.style.width = w + "px";
};

window.onmouseup = () => {
  resizing = false;
  document.body.style.cursor = "";
};

// --------------------
setInterval(() => {
  if (!Core.locked && lockScreen.classList.contains("active")) showApp();
}, 50);

showLock();
window.UI = UI;
