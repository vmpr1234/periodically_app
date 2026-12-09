// account.js: the Account page. The real work (keys, syncing, merging) is in js/sync.js.

const accountData = loadData();
const $ = function (id) { return document.getElementById(id); };

const messageEl = $("message");
const MASK = "\u2022\u2022\u2022\u2022-\u2022\u2022\u2022\u2022-\u2022\u2022\u2022\u2022-\u2022\u2022\u2022\u2022-\u2022\u2022\u2022\u2022-\u2022\u2022\u2022\u2022-\u2022\u2022\u2022\u2022-\u2022\u2022\u2022\u2022";
let keyShown = false;

// ---------- small helpers ----------

function showMessage(text, isError) {
  messageEl.textContent = text;
  messageEl.classList.toggle("error", !!isError);
  messageEl.hidden = !text;
}

// "just now", "5 minutes ago", ...
function timeAgo(time) {
  const seconds = Math.round((Date.now() - time) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return minutes + (minutes === 1 ? " minute ago" : " minutes ago");
  const hours = Math.round(minutes / 60);
  if (hours < 48) return hours + (hours === 1 ? " hour ago" : " hours ago");
  return Math.round(hours / 24) + " days ago";
}

// The site's own confirm message. Resolves to true if the person presses the main button.
function confirmDialog(title, text, okLabel) {
  return new Promise(function (resolve) {
    const dialog = $("confirm-dialog");
    $("confirm-title").textContent = title;
    $("confirm-text").textContent = text;
    $("confirm-ok").textContent = okLabel;
    dialog.hidden = false;
    $("confirm-cancel").focus();             // the safe choice is selected first

    function finish(answer) {
      dialog.hidden = true;
      $("confirm-ok").onclick = $("confirm-cancel").onclick = dialog.onclick = document.onkeydown = null;
      resolve(answer);
    }
    $("confirm-ok").onclick = function () { finish(true); };
    $("confirm-cancel").onclick = function () { finish(false); };
    dialog.onclick = function (event) { if (event.target === dialog) finish(false); };
    document.onkeydown = function (event) { if (event.key === "Escape") finish(false); };
  });
}

// Run an action with its button switched off, and show any error as a message.
async function perform(button, action) {
  button.disabled = true;
  try {
    await action();
  } catch (error) {
    showMessage(error.message, true);
  } finally {
    button.disabled = false;
    render();
  }
}

// ---------- drawing the page ----------

function render() {
  const linked = !!accountData.account.key;
  $("signed-out").hidden = linked;
  $("signed-in").hidden = !linked;

  // Tell the person up front if syncing can't work yet.
  const note = $("cloud-note");
  if (!Sync.configured()) {
    note.textContent = "Cloud sync isn't set up yet, so keys and backups work but devices can't sync. See \"Account and syncing\" in the README.";
  } else if (!window.crypto || !crypto.subtle) {
    note.textContent = "Syncing needs a secure page (https:// or localhost). This page isn't one.";
  } else {
    note.textContent = "";
  }
  note.hidden = !note.textContent;

  if (!linked) return;
  const key = accountData.account.key;
  $("key-box").textContent = keyShown ? Sync.formatKey(key) : MASK;
  $("reveal").textContent = keyShown ? "Hide key" : "Show key";
  $("qr-wrap").hidden = !keyShown;
  if (keyShown) drawQr(key);

  const last = accountData.account.lastSynced;
  $("sync-status").textContent = !Sync.configured() ? "Cloud sync isn't set up."
    : last ? "Synced " + timeAgo(last) + "." : "Not synced yet.";
}

// The QR code holds a link to this page with the key after the # (which is never sent to any server).
function drawQr(key) {
  const link = location.href.split("#")[0] + "#key=" + key;
  try {
    const qr = qrcode(0, "M");
    qr.addData(link);
    qr.make();
    $("qr").innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });   // only the library's own squares
  } catch (error) {
    $("qr").textContent = "The QR code couldn't be made.";
  }
}

// ---------- buttons ----------

$("create").addEventListener("click", function () {
  perform($("create"), async function () {
    const result = await Sync.createAccount(accountData);
    keyShown = true;
    showMessage(result.uploaded
      ? "Account created. Write your key down somewhere safe."
      : "Account created on this device. Write your key down somewhere safe. (Not uploaded yet: " + result.note + ")", false);
  });
});

$("link").addEventListener("click", function () {
  perform($("link"), async function () {
    await Sync.linkAccount(accountData, $("link-key").value);
    $("link-key").value = "";
    showMessage("This device is linked. Your data has been combined.", false);
  });
});

$("reveal").addEventListener("click", function () {
  keyShown = !keyShown;
  render();
});

$("copy").addEventListener("click", async function () {
  try {
    await navigator.clipboard.writeText(Sync.formatKey(accountData.account.key));
    showMessage("Key copied.", false);
  } catch (error) {
    keyShown = true;                   // the browser wouldn't let us copy, so show it to copy by hand
    render();
    showMessage("Couldn't copy automatically. Select the key above and copy it yourself.", true);
  }
});

$("sync-now").addEventListener("click", function () {
  perform($("sync-now"), async function () {
    const result = await Sync.run(accountData);
    showMessage(result.uploaded ? "Synced. Your changes were uploaded." : "Synced. Everything was already up to date.", false);
  });
});

$("backup").addEventListener("click", function () {
  const file = new Blob([Sync.exportBackup(accountData)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "periodically-backup-" + new Date().toISOString().slice(0, 10) + ".json";
  link.click();
  URL.revokeObjectURL(link.href);
  showMessage("Backup downloaded.", false);
});

$("restore").addEventListener("click", function () { $("restore-file").click(); });
$("restore-file").addEventListener("change", async function () {
  const file = $("restore-file").files[0];
  $("restore-file").value = "";
  if (!file) return;
  try {
    const added = Sync.importBackup(accountData, await file.text());
    showMessage("Backup restored: " + added.sessions + " new sessions and " + added.ledger + " new coin or upgrade entries.", false);
    render();
  } catch (error) {
    showMessage(error.message, true);
  }
});

$("new-key").addEventListener("click", function () {
  perform($("new-key"), async function () {
    const ok = await confirmDialog("Make a new key?",
      "Your old key will stop working right away. Every other device has to be linked again with the new key.", "Make new key");
    if (!ok) return;
    await Sync.newKey(accountData);
    keyShown = true;
    showMessage("Your new key is ready. Write it down.", false);
  });
});

$("sign-out").addEventListener("click", function () {
  perform($("sign-out"), async function () {
    const ok = await confirmDialog("Unlink this device?",
      "Your data stays on this device and in the cloud. You'll need your key to link again.", "Unlink");
    if (!ok) return;
    Sync.signOut(accountData);
    keyShown = false;
    showMessage("This device is unlinked.", false);
  });
});

$("delete-cloud").addEventListener("click", function () {
  perform($("delete-cloud"), async function () {
    const ok = await confirmDialog("Delete your cloud data?",
      "This permanently removes your account's copy from the server and unlinks this device. Data on this device stays. Your other devices will lose the link.", "Delete");
    if (!ok) return;
    await Sync.deleteCloud(accountData);
    keyShown = false;
    showMessage("Your cloud data was deleted and this device is unlinked.", false);
  });
});

// ---------- opening a link that has a key in it (from the QR code) ----------

async function handleKeyLink() {
  const match = /^#key=(.+)$/.exec(location.hash);
  if (!match) return;
  history.replaceState(null, "", location.pathname + location.search);   // take the key out of the address bar
  const key = Sync.cleanKey(match[1]);

  if (!Sync.isValidKey(key)) return showMessage("The link's key doesn't look right.", true);
  if (accountData.account.key) {
    return showMessage(accountData.account.key === key ? "This device is already linked to that account."
      : "This device is already linked to an account. Unlink it first, then open the link again.", true);
  }
  // Never link silently: a link from somewhere else could point at someone else's account.
  const ok = await confirmDialog("Link this device?",
    "This link wants to link this device to the account " + key.slice(0, 4) + "\u2026" + key.slice(-4) +
    ". Your data on this device will be combined with it. Only continue if this is your own key.", "Link");
  if (!ok) return;
  try {
    await Sync.linkAccount(accountData, key);
    showMessage("This device is linked. Your data has been combined.", false);
  } catch (error) {
    showMessage(error.message, true);
  }
  render();
}

render();
handleKeyLink();
