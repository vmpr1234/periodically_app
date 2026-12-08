// shop.js: the upgrade shop. Spend coins on the upgrades defined in upgrades.js.

const shopData = loadData();
const shopCoinsEl = document.getElementById("coin-count");
const shopListEl = document.getElementById("shop-list");

// Keep the hint under the title in step with COIN_PER_MINUTE.
document.getElementById("earn-hint").textContent =
  "Earn " + COIN_PER_MINUTE + (COIN_PER_MINUTE === 1 ? " coin" : " coins") + " for every full minute you focus.";

function buyUpgrade(def) {
  const owned = shopData.upgrades[def.id];
  const cost = def.cost(owned);
  if (shopData.coins < cost) return;
  if (def.maxLevel && owned >= def.maxLevel) return;

  shopData.coins -= cost;
  shopData.upgrades[def.id] += 1;
  saveData(shopData);
  renderShop();
}

function renderShop() {
  shopCoinsEl.textContent = shopData.coins;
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
