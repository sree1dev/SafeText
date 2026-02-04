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

// --------------------
// UI STATE
// --------------------
let unlocking = false;

// --------------------
// LOCK / APP
// --------------------
function showLock() {
  Log.info("UI", "showLock");
  lockScreen.classList.add("active");
  appScreen.classList.remove("active");
  lockInput.disabled = false;
  lockInput.value = "";
  lockMsg.classList.add("hidden");
  lockInput.focus();
}

function showApp() {
  Log.info("UI", "showApp");
  lockScreen.classList.remove("active");
  appScreen.classList.add("active");
  renderTree();
}

// --------------------
// JAIL
// --------------------
function showJail() {
  Log.warn("UI", "JAILED");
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
  renderNode(Tree.getIndex().root, treeEl, 0);
}

function renderNode(node, container, depth) {
  if (node.type !== "folder") return;

  for (const child of node.children) {
    const div = document.createElement("div");
    div.className = "tree-node";
    div.style.paddingLeft = `${depth * 12}px`;

    if (child.type === "folder") {
      div.textContent = `📁 ${child.name}`;
      div.classList.add("tree-folder");
      div.onclick = () => {
        Tree.toggleFolder(child.id);
        renderTree();
      };
      container.appendChild(div);

      if (!child.collapsed) {
        renderNode(child, container, depth + 1);
      }
    }

    if (child.type === "file") {
      div.textContent = `📄 ${child.name}`;
      div.classList.add("tree-file");
      div.onclick = async () => {
        await Core.openFile(child.id);
        editorEl.textContent = Cache.getContent(child.id);
      };
      container.appendChild(div);
    }
  }
}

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

  if (result.status === "JAILED") {
    showJail();
    return;
  }

  // SUCCESS is handled internally by Core.onUnlockSuccess()
  // UI reacts only when app state changes
});

// --------------------
// WATCH FOR UNLOCK SIDE-EFFECT
// --------------------
const unlockObserver = setInterval(() => {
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
