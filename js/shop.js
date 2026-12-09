// shop.js: the upgrade shop. Spend coins on the upgrades defined in upgrades.js.

const shopData = loadData();
const shopCoinsEl = document.getElementById("coin-count");
const shopListEl = document.getElementById("shop-list");

// Keep the hint under the title in step with COIN_PER_MINUTE.
document.getElementById("earn-hint").textContent =
  "Earn " + COIN_PER_MINUTE + (COIN_PER_MINUTE === 1 ? " coin" : " coins") + " for every full minute you focus.";

// Quietly sync if this device is linked to an account (see js/sync.js).
let shopSyncing = false;
function syncQuietly() {
  if (shopSyncing || !shopData.account.key || !Sync.configured()) return;
  shopSyncing = true;
  Sync.run(shopData).then(renderShop).catch(function (error) {
    console.warn("Sync:", error.message);
  }).then(function () { shopSyncing = false; });
}

function buyUpgrade(def) {
  const owned = shopData.upgrades[def.id];
  const cost = def.cost(owned);
  if (shopData.coins < cost) return;
  if (def.maxLevel && owned >= def.maxLevel) return;

  const bought = {};
  bought[def.id] = 1;
  addEvent(shopData, { coins: -cost, owned: bought, note: "bought " + def.name });
  saveData(shopData);
  renderShop();
  syncQuietly();
}

const loadoutBoxes = { booster: "use-booster", skip: "use-skip", strict: "use-strict" };
Object.keys(loadoutBoxes).forEach(function (key) {
  document.getElementById(loadoutBoxes[key]).addEventListener("change", function (e) {
    Loadout.set(key, e.target.checked);
  });
});

function renderLoadout() {
  const saved = Loadout.get();
  const owned = shopData.upgrades;
  ["booster", "skip"].forEach(function (key) {
    const box = document.getElementById(loadoutBoxes[key]);
    box.disabled = owned[key] === 0;
    box.checked = saved[key] && owned[key] > 0;
    document.getElementById(key + "-count").textContent = owned[key];
  });
  document.getElementById("use-strict").checked = saved.strict;
  document.getElementById("stabiliser-count").textContent = owned.stabiliser;
}

function renderShop() {
  shopCoinsEl.textContent = shopData.coins;
  renderLoadout();
  shopListEl.innerHTML = "";

  UPGRADES.forEach(function (def) {
    const owned = shopData.upgrades[def.id];
    const maxed = def.maxLevel && owned >= def.maxLevel;
    const cost = def.cost(owned);

    const card = document.createElement("div");
    card.className = "shop-card";

    const title = document.createElement("h2");
    title.textContent = def.name;
    const description = document.createElement("p");
    description.textContent = def.description;
    const status = document.createElement("p");
    status.className = "shop-status";
    status.textContent = def.status(owned);

    const button = document.createElement("button");
    button.className = "buy-button";
    button.textContent = maxed ? "Max level" : "Buy for " + cost + " coins";
    button.disabled = maxed || shopData.coins < cost;
    button.addEventListener("click", function () { buyUpgrade(def); });

    card.append(title, description, status, button);
    shopListEl.appendChild(card);
  });
}

renderShop();
syncQuietly();
