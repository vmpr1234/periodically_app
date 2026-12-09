// sync.js: the account key and syncing between devices.
//
// HOW IT WORKS
//  - Your "account" is just a random key (32 letters and numbers, shown as XXXX-XXXX-...). There is no
//    email and no password. Anyone who has the key can open the account, so keep it private.
//  - From the key we work out three things (with SHA-256, in your browser):
//      an ID       where your data is stored on the server,
//      a write key proves you own that ID when saving, and
//      an encryption key which scrambles your data BEFORE it leaves the device.
//    The server only ever sees the ID and scrambled data. It never sees the key or your sessions.
//  - Syncing = download the scrambled copy, unscramble it, MERGE it with this device (combine the lists of
//    sessions, coins and tags, see storage.js), and upload the result if anything changed.
//  - The server is a free Supabase project (see supabase/setup.sql and js/sync-config.js).
//
// Not synced on purpose: settings (like the theme), the running session, and the Testing Lab reset.

const Sync = (function () {
  const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";   // no I, L, O or U, so keys are hard to misread
  const KEY_LENGTH = 32;                                  // 30 random characters + 2 check characters

  // ---------- the key ----------

  // Two check characters at the end catch most typing mistakes before we ever contact the server.
  function checkChars(values) {
    let a = 0, b = 0;
    values.forEach(function (v, i) {
      a += v * (2 * i + 1);
      b += v * (6 * i + 1);
    });
    return [a % 32, b % 32];
  }

  // Make a new random key. Returns it in the clean form (no dashes).
  function generateKey() {
    const random = new Uint8Array(30);
    crypto.getRandomValues(random);
    const values = Array.from(random, function (n) { return n % 32; });   // 256 is a multiple of 32, so this is fair
    return values.concat(checkChars(values)).map(function (v) { return ALPHABET[v]; }).join("");
  }

  // Tidy up what someone typed or pasted: capitals, no dashes or spaces, look-alike letters fixed.
  function cleanKey(text) {
    return String(text || "").toUpperCase()
      .replace(/O/g, "0").replace(/[IL]/g, "1")
      .replace(/[^0-9A-Z]/g, "");
  }

  // Is this a properly formed key (right length, right letters, check characters match)?
  function isValidKey(text) {
    const key = cleanKey(text);
    if (key.length !== KEY_LENGTH) return false;
    const values = key.split("").map(function (c) { return ALPHABET.indexOf(c); });
    if (values.indexOf(-1) !== -1) return false;
    const check = checkChars(values.slice(0, 30));
    return check[0] === values[30] && check[1] === values[31];
  }

  // XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX
  function formatKey(key) {
    return cleanKey(key).match(/.{1,4}/g).join("-");
  }

  // ---------- scrambling (Web Crypto) ----------

  function needSecurePage() {
    if (!window.crypto || !crypto.subtle) {
      throw new Error("Syncing needs a secure page (https:// or localhost). Open the site that way and try again.");
    }
  }

  async function sha256(text) {
    return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  }

  function toHex(bytes) {
    return Array.from(bytes, function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  function toBase64(bytes) {
    let text = "";
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(text);
  }

  function fromBase64(text) {
    const binary = atob(text);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  // From the key: where the data lives (id), the proof of ownership (write) and the scrambling key (enc).
  async function deriveKeys(key) {
    needSecurePage();
    const clean = cleanKey(key);
    return {
      id: toHex(await sha256("periodically/id/" + clean)),
      write: toHex(await sha256("periodically/write/" + clean)),
      enc: await crypto.subtle.importKey("raw", await sha256("periodically/enc/" + clean), "AES-GCM", false, ["encrypt", "decrypt"]),
    };
  }

  async function encrypt(encKey, object) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const scrambled = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, encKey,
      new TextEncoder().encode(JSON.stringify(object))));
    const out = new Uint8Array(iv.length + scrambled.length);
    out.set(iv);
    out.set(scrambled, iv.length);
    return toBase64(out);
  }

  async function decrypt(encKey, text) {
    const bytes = fromBase64(text);
    try {
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.subarray(0, 12) }, encKey, bytes.subarray(12));
      return JSON.parse(new TextDecoder().decode(plain));
    } catch (error) {
      throw new Error("Could not unscramble the saved data. The key may be wrong.");
    }
  }

  // ---------- talking to the server ----------

  function configured() {
    return typeof SUPABASE_URL === "string" && SUPABASE_URL !== "" &&
      typeof SUPABASE_KEY === "string" && SUPABASE_KEY !== "";
  }

  async function rpc(name, args) {
    if (!configured()) throw new Error("Cloud sync isn't set up yet. Add your Supabase details to js/sync-config.js.");
    const headers = { "Content-Type": "application/json", apikey: SUPABASE_KEY };
    if (SUPABASE_KEY.indexOf("eyJ") === 0) headers.Authorization = "Bearer " + SUPABASE_KEY;   // older style keys

    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 15000);
    let response;
    try {
      response = await fetch(SUPABASE_URL.replace(/\/+$/, "") + "/rest/v1/rpc/" + name,
        { method: "POST", headers: headers, body: JSON.stringify(args), signal: controller.signal });
    } catch (error) {
      throw new Error("Couldn't reach the server. Check your internet connection.");
    } finally {
      clearTimeout(timer);
    }
    if (!response.ok) throw new Error("The server said no (" + response.status + "). Check the setup in supabase/setup.sql.");
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  // The saved copy for this id, or null if there isn't one.
  async function serverGet(id) {
    const rows = await rpc("sync_get", { p_id: id });
    return rows && rows.length ? rows[0] : null;
  }

  // Save a copy. expected = the version we last saw (null if we think there is none yet).
  // Returns the new version, or null if someone else saved in the meantime.
  async function serverPut(id, write, blob, expected) {
    return rpc("sync_put", { p_id: id, p_write: write, p_data: blob, p_expected: expected });
  }

  async function serverDelete(id, write) {
    return rpc("sync_delete", { p_id: id, p_write: write });
  }

  // ---------- merging ----------

  // Join two lists, keeping the first item for each id.
  function unionBy(first, second, keyOf) {
    const seen = {};
    const out = [];
    first.concat(second).forEach(function (item) {
      const key = keyOf(item);
      if (!seen[key]) { seen[key] = true; out.push(item); }
    });
    return out;
  }

  // Tags can be renamed, recoloured and deleted (see settings.js). Each edit sets `at` (a time stamp),
  // and the newest version of a tag wins. Deleting only marks it `deleted`, so it stays deleted everywhere.
  function mergeTags(mine, theirs) {
    const byId = {};
    const order = [];
    mine.concat(theirs).forEach(function (tag) {
      const known = byId[tag.id];
      if (!known) { byId[tag.id] = tag; order.push(tag.id); }
      else if ((tag.at || 0) > (known.at || 0)) byId[tag.id] = tag;
    });
    return order.map(function (id) { return byId[id]; });
  }

  const isNumber = function (n) { return typeof n === "number" && isFinite(n); };

  // Throw away anything in a downloaded copy that doesn't look right.
  function cleanPayload(payload) {
    const p = payload && typeof payload === "object" ? payload : {};
    return {
      sessions: (Array.isArray(p.sessions) ? p.sessions : []).filter(function (s) {
        return s && isNumber(s.id) && isNumber(s.start) && isNumber(s.seconds);
      }),
      ledger: (Array.isArray(p.ledger) ? p.ledger : []).filter(function (e) {
        return e && typeof e.id === "string" && isNumber(e.at) && isNumber(e.coins || 0) && typeof (e.owned || {}) === "object";
      }),
      tags: (Array.isArray(p.tags) ? p.tags : []).filter(function (t) {
        return t && typeof t.id === "string" && typeof t.name === "string";
      }),
    };
  }

  // Combine a downloaded copy into this device's data (changes data, does not save it).
  function mergeInto(data, remote) {
    const r = cleanPayload(remote);
    data.sessions = unionBy(data.sessions, r.sessions, function (s) { return s.id; })
      .sort(function (a, b) { return a.start - b.start; });
    data.ledger = unionBy(data.ledger, r.ledger, function (e) { return e.id; })
      .sort(function (a, b) { return a.at - b.at || (a.id < b.id ? -1 : 1); });
    data.tags = mergeTags(data.tags, r.tags);
    recompute(data);
  }

  // The part of the data that gets synced, always in the same order so two copies can be compared.
  function payloadOf(data) {
    return cleanPayload({
      sessions: data.sessions.slice().sort(function (a, b) { return a.id - b.id; }),
      ledger: data.ledger.slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; }),
      tags: data.tags.slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; }),
    });
  }

  function sameContent(a, b) {
    return JSON.stringify(payloadOf(a)) === JSON.stringify(payloadOf(b));
  }

  // ---------- the things the pages call ----------

  // Download, merge, and upload if anything changed. Changes `data` in place and saves it.
  async function run(data) {
    if (!data.account.key) throw new Error("This device isn't linked to an account yet.");
    const keys = await deriveKeys(data.account.key);

    for (let attempt = 0; attempt < 3; attempt++) {
      const remote = await serverGet(keys.id);
      if (!remote && data.account.version) {
        throw new Error("This account was deleted, or its key was replaced. Link this device with the new key.");
      }

      const remotePayload = remote ? await decrypt(keys.enc, remote.data) : null;
      mergeInto(data, remotePayload);

      // Nothing new to upload if the server's copy already has everything we have.
      const remoteData = { sessions: [], ledger: [], tags: [] };
      if (remote) mergeInto(remoteData, remotePayload);
      if (remote && sameContent(remoteData, data)) {
        data.account.lastSynced = Date.now();
        data.account.version = remote.updated_at;
        saveData(data);
        return { uploaded: false };
      }

      const version = await serverPut(keys.id, keys.write, await encrypt(keys.enc, payloadOf(data)), remote ? remote.updated_at : null);
      if (version) {
        data.account.lastSynced = Date.now();
        data.account.version = version;
        saveData(data);
        return { uploaded: true };
      }
      // Another device saved at the same moment: download again, merge, and retry.
    }
    saveData(data);
    throw new Error("Another device was saving at the same time. Try again in a moment.");
  }

  // Make a brand new account on this device and, if the server is set up, upload to it.
  // Returns { key, uploaded, note }.
  async function createAccount(data) {
    const key = generateKey();
    data.account = { key: key, lastSynced: null, version: null };
    saveData(data);
    try {
      await run(data);
      return { key: key, uploaded: true, note: "" };
    } catch (error) {
      return { key: key, uploaded: false, note: error.message };
    }
  }

  // Link this device to an existing account by typing its key. Combines this device's data with the account.
  async function linkAccount(data, typedKey) {
    if (!isValidKey(typedKey)) throw new Error("That key doesn't look right. Check it for typing mistakes.");
    const key = cleanKey(typedKey);
    const keys = await deriveKeys(key);
    if (!await serverGet(keys.id)) throw new Error("No account was found for that key.");
    data.account = { key: key, lastSynced: null, version: null };
    saveData(data);
    return run(data);
  }

  // Replace the key. The data moves to the new key and the old copy is deleted from the server.
  async function newKey(data) {
    await run(data);                       // make sure nothing is lost first
    const oldKeys = await deriveKeys(data.account.key);
    const key = generateKey();
    const keys = await deriveKeys(key);
    const version = await serverPut(keys.id, keys.write, await encrypt(keys.enc, payloadOf(data)), null);
    if (!version) throw new Error("Could not save under the new key. Nothing was changed.");
    await serverDelete(oldKeys.id, oldKeys.write);
    data.account = { key: key, lastSynced: Date.now(), version: version };
    saveData(data);
    return key;
  }

  // Remove the scrambled copy from the server and unlink this device. Data on this device stays.
  async function deleteCloud(data) {
    const keys = await deriveKeys(data.account.key);
    await serverDelete(keys.id, keys.write);
    data.account = { key: null, lastSynced: null, version: null };
    saveData(data);
  }

  // Unlink this device but leave the cloud copy alone.
  function signOut(data) {
    data.account = { key: null, lastSynced: null, version: null };
    saveData(data);
  }

  // A backup file (as text). It doesn't include your key.
  function exportBackup(data) {
    return JSON.stringify(Object.assign({ app: "periodically", version: 1, exportedAt: new Date().toISOString() }, payloadOf(data)), null, 2);
  }

  // Combine a backup file into this device's data. Returns how many sessions and ledger entries were new.
  function importBackup(data, text) {
    let parsed;
    try { parsed = JSON.parse(text); } catch (error) { throw new Error("That file isn't a Periodically backup."); }
    if (!parsed || parsed.app !== "periodically") throw new Error("That file isn't a Periodically backup.");
    const before = { sessions: data.sessions.length, ledger: data.ledger.length };
    mergeInto(data, parsed);
    saveData(data);
    return { sessions: data.sessions.length - before.sessions, ledger: data.ledger.length - before.ledger };
  }

  return {
    configured: configured,
    generateKey: generateKey, cleanKey: cleanKey, isValidKey: isValidKey, formatKey: formatKey,
    run: run, createAccount: createAccount, linkAccount: linkAccount, newKey: newKey,
    deleteCloud: deleteCloud, signOut: signOut, exportBackup: exportBackup, importBackup: importBackup,
    _test: { mergeInto: mergeInto, payloadOf: payloadOf, deriveKeys: deriveKeys, encrypt: encrypt, decrypt: decrypt },
  };
})();
