/* ui.js
   UI ONLY — no crypto, no drive, no persistence
   No password knowledge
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

// --------------------
// UI STATE
// --------------------
let unlocking = false;

// visible ROOT is the default + fallback
let selectedNodeId = "ROOT";
let selectedNodeType = "folder";

// --------------------
// LOCK / APP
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

// --------------------
// JAIL
// --------------------
function showJail() {
  lockInput.disabled = true;
  lockMsg.classList.remove("hidden");
}

// --------------------
// PASSWORD INPUT API (CALLED BY CORE)
// --------------------
UI.clearPasswordInput = function () {
  lockInput.value = "";
};

// --------------------
// TREE RENDERING
// --------------------
function renderTree() {
  treeEl.innerHTML = "";

  // render ONLY the visible ROOT
  const root = Tree.getRootFolder();
  renderNode(root, treeEl, 0);
}

function renderNode(node, container, depth) {
  if (node.type !== "folder") return;

  const div = document.createElement("div");
  div.className = "tree-node tree-folder";
  div.style.paddingLeft = `${depth * 12}px`;
  div.dataset.id = node.id;
  div.textContent = `📁 ${node.name}`;

  if (node.id === selectedNodeId) {
    div.classList.add("tree-selected");
  }

  div.onclick = () => {
    selectedNodeId = node.id;
    selectedNodeType = "folder";
    Tree.toggleFolder(node.id);
    renderTree();
  };

  container.appendChild(div);

  if (node.collapsed) return;

  for (const child of node.children) {
    if (child.type === "folder") {
      renderNode(child, container, depth + 1);
    }

    if (child.type === "file") {
      const f = document.createElement("div");
      f.className = "tree-node tree-file";
      f.style.paddingLeft = `${(depth + 1) * 12}px`;
      f.textContent = `📄 ${child.name}`;

      if (child.id === selectedNodeId) {
        f.classList.add("tree-selected");
      }

      f.onclick = async () => {
        selectedNodeId = child.id;
        selectedNodeType = "file";
        await Core.openFile(child.id);
        editorEl.textContent = Cache.getContent(child.id);
        renderTree();
      };

      container.appendChild(f);
    }
  }
}

// --------------------
// ADD FOLDER / FILE (ROOT-AWARE)
// --------------------
addFolderBtn.onclick = () => {
  const name = prompt("Folder name");
  if (!name) return;

  const parentId =
    selectedNodeType === "folder" ? selectedNodeId : "ROOT";

  const parent = Tree.getNode(parentId);
  if (parent) parent.collapsed = false;

  const id = Tree.createFolder(parentId, name);
  selectedNodeId = id;
  selectedNodeType = "folder";

  renderTree();
};

addFileBtn.onclick = () => {
  const name = prompt("File name");
  if (!name) return;

  const parentId =
    selectedNodeType === "folder" ? selectedNodeId : "ROOT";

  const parent = Tree.getNode(parentId);
  if (parent) parent.collapsed = false;

  const fileId = Tree.createFile(parentId, name);
  selectedNodeId = fileId;
  selectedNodeType = "file";

  Core.openFile(fileId);
  editorEl.textContent = "";
  renderTree();
};

// --------------------
// EDITOR
// --------------------
editorEl.addEventListener("input", () => {
  Core.onEditorChange(editorEl.textContent);
});

// --------------------
// TOP BAR
// --------------------
saveBtn.onclick = async () => {
  await Core.saveAll();
};

logoutBtn.onclick = async () => {
  await Core.logout();
  showLock();
};

// --------------------
// PASSWORD INPUT (DUMB PIPE)
// --------------------
lockInput.addEventListener("input", () => {
  if (Core.isJailReleased()) {
    lockInput.disabled = false;
    lockMsg.classList.add("hidden");
    lockInput.focus();
  }

  if (lockInput.disabled || unlocking) return;

  const result = Core.checkPasswordProgress(lockInput.value);
  if (result.status === "JAILED") showJail();
});

// --------------------
// WATCH FOR UNLOCK
// --------------------
setInterval(() => {
  if (!Core.locked && lockScreen.classList.contains("active")) {
    showApp();
  }
}, 50);

// --------------------
// BOOT
// --------------------
showLock();

// --------------------
// EXPORT
// --------------------
window.UI = UI;
