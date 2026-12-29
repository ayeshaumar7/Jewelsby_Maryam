// WhatsApp number (e.g. "923001234567")
const PHONE = "03058487598";

// Secret unlock code for Owner Panel
const OWNER_PIN = "MARYAM";

// Fallback images (replace with your real image URLs or uploaded files in Owner Panel)
const DEFAULT_PRODUCTS = [
  { id: "flower", name: "Flower drop earrings", cat: "Earrings", price: 800, img: "assets/flower.jpg" },
  { id: "heart", name: "Crystal loop heart earrings", cat: "Earrings", price: 500, img: "assets/heart.jpg" },
  { id: "brooch", name: "Beaded round brooch", cat: "Brooches", price: 600, img: "assets/brooch.jpg" }
];

// Gentle SVG fallback if an image file isn't found yet (so nothing looks broken)
const FALLBACK_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" viewBox="0 0 400 500">
    <rect width="400" height="500" fill="#dcebe1"/>
    <rect x="24" y="24" width="352" height="452" rx="18" fill="#fffdf9" stroke="#3f6b4f" stroke-width="4" stroke-dasharray="10 8"/>
    <text x="200" y="240" text-anchor="middle" font-family="Georgia,serif" font-size="24" fill="#b34972">Jewels by Maryam</text>
    <text x="200" y="275" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#3f6b4f">Add photo in Owner Panel</text>
  </svg>`);

const $ = s => document.querySelector(s);
const safe = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

function loadJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function saveJSON(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

function getHiddenDefaults() {
  return loadJSON("hidden_defaults", []);
}

function getProducts() {
  const catalogOverride = loadJSON("catalog_override", null);
  const hidden = new Set(getHiddenDefaults());
  const base = (Array.isArray(catalogOverride) && catalogOverride.length ? catalogOverride : DEFAULT_PRODUCTS)
    .filter(p => !hidden.has(p.id));
  const custom = loadJSON("custom_products", []);
  return [...base, ...custom];
}
const getReviews = () => loadJSON("site_reviews", []);
const reviewsFor = id => getReviews().filter(r => r.product === id);

let cart = loadJSON("cart", {});
const pendingQty = {};

function saveCart() {
  saveJSON("cart", cart);
  const el = $("#count");
  if (el) el.textContent = Object.values(cart).reduce((a, b) => a + b, 0);
}
const cartItems = () => getProducts().filter(p => cart[p.id]);
const cartTotal = () => cartItems().reduce((s, p) => s + Number(p.price) * cart[p.id], 0);
const whatsapp = text => window.open(`https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`, "_blank");

// Theme
const savedTheme = localStorage.getItem("theme") || "light";
document.documentElement.setAttribute("data-theme", savedTheme);

// Drawer, Toast, Order Bar, Review Modal
document.body.insertAdjacentHTML("beforeend", `
  <div class="backdrop"></div>
  <aside class="side">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <a class="brand" href="index.html"><b>m.</b> Maryam</a>
      <button class="icon-btn close-side" aria-label="Close menu">✕</button>
    </div>
    <a href="index.html">Home</a>
    <a href="shop.html">Shop</a>
    <a href="custom.html">Custom Order</a>
    <a href="cart.html">Cart</a>
    <a href="https://instagram.com/jewelsby.maryam" target="_blank" rel="noopener">Instagram ↗</a>
  </aside>
  <div class="toast" role="status"></div>
  <a class="btn green bar" href="cart.html" hidden></a>
  <dialog id="review-dialog"></dialog>
`);

// Header search + theme + menu button (NO Owner link for customers)
const header = $("header");
if (header) {
  const brand = header.querySelector(".brand");
  const nav = header.querySelector("nav");
  const left = document.createElement("div");
  left.className = "header-left";
  left.innerHTML = `<button class="icon-btn open-side" aria-label="Open menu">☰</button>`;
  left.appendChild(brand);
  header.insertBefore(left, nav);

  nav.insertAdjacentHTML("beforebegin", `
    <div class="header-search">
      <input id="search" type="search" placeholder="Search earrings, brooches...">
    </div>
  `);
  nav.insertAdjacentHTML("beforeend", `
    <button class="icon-btn theme-toggle" aria-label="Toggle theme">${savedTheme === "dark" ? "☀️" : "🌙"}</button>
  `);

  const search = $("#search");
  search.value = new URLSearchParams(location.search).get("q") || "";
  search.addEventListener("input", () => showProducts());
  search.addEventListener("keydown", e => {
    if (e.key === "Enter" && !location.pathname.endsWith("shop.html")) {
      location.href = "shop.html?q=" + encodeURIComponent(e.target.value);
    }
  });
}

const side = $(".side"), backdrop = $(".backdrop");
const setSide = open => { side.classList.toggle("open", open); backdrop.classList.toggle("open", open); };
$(".open-side")?.addEventListener("click", () => setSide(true));
$(".close-side")?.addEventListener("click", () => setSide(false));
backdrop.addEventListener("click", () => setSide(false));

$(".theme-toggle")?.addEventListener("click", e => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("theme", next);
  e.currentTarget.textContent = next === "dark" ? "☀️" : "🌙";
});

function toast(msg) {
  const t = $(".toast");
  t.textContent = msg;
  t.style.display = "block";
  clearTimeout(t.timer);
  t.timer = setTimeout(() => t.style.display = "none", 2200);
}
function orderBar() {
  const n = cartItems().reduce((s, p) => s + cart[p.id], 0);
  const bar = $(".bar");
  bar.hidden = !n || !!$("#cart");
  bar.textContent = `Checkout (${n}) · Rs ${cartTotal()} →`;
}

let currentCat = "All";
function showProducts(cat = currentCat) {
  currentCat = cat;
  const box = $("[data-list]");
  if (!box) return;
  document.querySelectorAll(".chips button").forEach(b => b.classList.toggle("active", b.dataset.cat === cat));
  const q = ($("#search")?.value || "").trim().toLowerCase();
  const list = getProducts().filter(p => (cat === "All" || p.cat === cat) && `${p.name} ${p.cat}`.toLowerCase().includes(q));

  box.innerHTML = list.map(p => {
    const qty = pendingQty[p.id] || 1;
    const rev = reviewsFor(p.id).length;
    return `
      <article>
        <img src="${safe(p.img || FALLBACK_IMG)}" alt="${safe(p.name)}" onerror="this.src='${FALLBACK_IMG}'">
        <div class="meta"><span class="cat">${safe(p.cat)}</span><span class="price">Rs ${p.price}</span></div>
        <h3>${safe(p.name)}</h3>
        <div class="qty-row">
          <div class="qty-picker">
            <button type="button" data-qdec="${p.id}">−</button>
            <span id="pq-${p.id}">${qty}</span>
            <button type="button" data-qinc="${p.id}">+</button>
          </div>
          <button type="button" class="btn" data-add="${p.id}">Add to Cart</button>
        </div>
        <button type="button" class="link-btn" data-review="${p.id}">★ ${rev} ${rev === 1 ? "review" : "reviews"} · Write one</button>
      </article>
    `;
  }).join("") || `<p class="note" style="grid-column:1/-1">No pieces match that search.</p>`;
}

function showCart() {
  const box = $("#cart");
  if (!box) return;
  const items = cartItems();
  box.innerHTML = items.map(p => `
    <div class="row">
      <img src="${safe(p.img || FALLBACK_IMG)}" alt="${safe(p.name)}" onerror="this.src='${FALLBACK_IMG}'">
      <div class="row-info"><strong>${safe(p.name)}</strong><span>Rs ${p.price} × ${cart[p.id]} = Rs ${p.price * cart[p.id]}</span></div>
      <div class="qty-picker">
        <button type="button" data-cless="${p.id}">−</button>
        <span>${cart[p.id]}</span>
        <button type="button" data-cadd="${p.id}">+</button>
      </div>
    </div>
  `).join("") || `<p class="note">Cart is empty. <a href="shop.html">Go to shop</a></p>`;
  const total = $("#total");
  if (total) total.textContent = "Total: Rs " + cartTotal();
}

function openReviews(id) {
  const p = getProducts().find(x => x.id === id);
  if (!p) return;
  const dlg = $("#review-dialog");
  const list = reviewsFor(id);
  dlg.innerHTML = `
    <h3>${safe(p.name)}</h3>
    <div style="max-height:200px;overflow:auto;margin:10px 0">
      ${list.map(r => `<div class="review-item"><b>${"★".repeat(r.stars)}</b> ${safe(r.text)}<br><small>— ${safe(r.name)}</small></div>`).join("") || `<p class="note">No reviews yet.</p>`}
    </div>
    <label class="field">Your name<input id="rname" type="text"></label>
    <label class="field">Rating<select id="rstars"><option value="5">5 ★</option><option value="4">4 ★</option><option value="3">3 ★</option><option value="2">2 ★</option><option value="1">1 ★</option></select></label>
    <label class="field">Review<textarea id="rtext" rows="2"></textarea></label>
    <p id="rmsg" class="note"></p>
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button type="button" class="btn ghost" id="rclose">Close</button>
      <button type="button" class="btn green" id="rsend">Save Review</button>
    </div>
  `;
  $("#rclose").onclick = () => dlg.close();
  $("#rsend").onclick = () => {
    const name = $("#rname").value.trim(), text = $("#rtext").value.trim();
    if (!name || !text) return $("#rmsg").textContent = "Enter your name and review.";
    const all = getReviews();
    all.push({ product: id, name, stars: Number($("#rstars").value), text });
    saveJSON("site_reviews", all);
    showProducts(); openReviews(id); toast("Review saved!");
  };
  dlg.showModal();
}

document.addEventListener("click", e => {
  const { cat, qinc, qdec, add, cadd, cless, review } = e.target.dataset;
  if (cat) showProducts(cat);
  if (qinc) { pendingQty[qinc] = (pendingQty[qinc] || 1) + 1; $(`#pq-${qinc}`).textContent = pendingQty[qinc]; }
  if (qdec) { pendingQty[qdec] = Math.max(1, (pendingQty[qdec] || 1) - 1); $(`#pq-${qdec}`).textContent = pendingQty[qdec]; }
  if (add) {
    const q = pendingQty[add] || 1;
    cart[add] = (cart[add] || 0) + q;
    pendingQty[add] = 1;
    saveCart(); showProducts(); orderBar(); toast(`Added ${q} to cart`);
  }
  if (cadd) { cart[cadd] = (cart[cadd] || 0) + 1; saveCart(); showCart(); orderBar(); }
  if (cless) { if (--cart[cless] <= 0) delete cart[cless]; saveCart(); showCart(); orderBar(); }
  if (review) openReviews(review);

  if (e.target.id === "confirm") {
    const name = $("#name").value.trim(), address = $("#address").value.trim(), payment = $("#payment").value;
    if (!cartItems().length || !name || !address) return $("#msg").textContent = "Add items, name, and address first.";
    if (!PHONE) return $("#msg").textContent = "Add your WhatsApp number in PHONE inside app.js first.";
    whatsapp(
      "Assalam o alaikum! Order from Jewels by Maryam:\n" +
      cartItems().map(p => `${cart[p.id]} x ${p.name} (Rs ${p.price * cart[p.id]})`).join("\n") +
      `\nTotal: Rs ${cartTotal()}\nPayment Method: ${payment}\nName: ${name}\nAddress: ${address}`
    );
  }
  if (e.target.id === "send") {
    const idea = $("#idea").value.trim();
    if (!idea) return $("#msg").textContent = "Write your custom idea first.";
    if (!PHONE) return $("#msg").textContent = "Add your WhatsApp number in PHONE inside app.js first.";
    whatsapp(`Custom order from ${$("#cname").value.trim() || "customer"}:\n${idea}`);
  }
});

// Hero 3D Stack
const hero = $(".hero");
if (hero && !hero.querySelector(".stack")) {
  const top3 = getProducts().slice(0, 3);
  hero.insertAdjacentHTML("beforeend",
    `<div class="stack">${top3.map(p => `<img src="${safe(p.img || FALLBACK_IMG)}" alt="${safe(p.name)}" onerror="this.src='${FALLBACK_IMG}'">`).join("")}</div>`
  );
}

// Owner Panel Gate + Export Catalog JSON (no DB needed)
const adminGate = $("#admin-gate");
const adminApp = $("#admin-app");
if (adminGate && adminApp) {
  const keyParam = new URLSearchParams(location.search).get("key");
  const unlocked = sessionStorage.getItem("owner_ok") === "1" || keyParam === OWNER_PIN;
  if (unlocked) {
    sessionStorage.setItem("owner_ok", "1");
    adminGate.hidden = true;
    adminApp.hidden = false;
    renderAdmin();
  }
  const unlock = () => {
    if ($("#pin-input").value.trim() === OWNER_PIN) {
      sessionStorage.setItem("owner_ok", "1");
      adminGate.hidden = true;
      adminApp.hidden = false;
      renderAdmin();
    } else {
      $("#pin-msg").textContent = "Wrong PIN.";
    }
  };
  $("#unlock-btn")?.addEventListener("click", unlock);
  $("#pin-input")?.addEventListener("keydown", e => { if (e.key === "Enter") unlock(); });
}

function renderAdmin() {
  const box = $("#admin-list");
  const defaultsBox = $("#admin-defaults");
  if (!box) return;

  const custom = loadJSON("custom_products", []);
  box.innerHTML = custom.map(p => `
    <div class="row">
      <img src="${safe(p.img || FALLBACK_IMG)}" alt="${safe(p.name)}">
      <div class="row-info"><strong>${safe(p.name)}</strong><span>${safe(p.cat)} · Rs ${p.price}</span></div>
      <button type="button" class="btn ghost" data-del="${p.id}">Remove</button>
    </div>
  `).join("") || `<p class="note">No extra items yet.</p>`;

  if (defaultsBox) {
    const hidden = new Set(getHiddenDefaults());
    defaultsBox.innerHTML = DEFAULT_PRODUCTS.map(p => {
      const isHidden = hidden.has(p.id);
      return `
        <div class="row">
          <img src="${safe(p.img || FALLBACK_IMG)}" alt="${safe(p.name)}">
          <div class="row-info"><strong>${safe(p.name)}</strong><span>${isHidden ? "Hidden from shop" : "Starter item"} · Rs ${p.price}</span></div>
          <button type="button" class="btn ghost" data-${isHidden ? "restore" : "hide"}="${p.id}">${isHidden ? "Restore" : "Hide"}</button>
        </div>
      `;
    }).join("");
  }

  const exportBtn = $("#export-json");
  if (exportBtn) {
    exportBtn.onclick = () => {
      const blob = new Blob([JSON.stringify(getProducts(), null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "catalog.json";
      a.click();
      toast("Exported catalog.json");
    };
  }
}

$("#admin-form")?.addEventListener("submit", e => {
  e.preventDefault();
  const name = $("#p-name").value.trim();
  const cat = $("#p-cat").value;
  const price = Number($("#p-price").value);
  const url = $("#p-url").value.trim();
  const file = $("#p-file").files[0];

  const saveItem = img => {
    const list = loadJSON("custom_products", []);
    list.push({ id: "item_" + Date.now(), name, cat, price, img });
    saveJSON("custom_products", list);
    e.target.reset();
    renderAdmin();
    toast("Added to shop!");
  };

  if (file) {
    const r = new FileReader();
    r.onload = () => saveItem(r.result);
    r.readAsDataURL(file);
  } else if (url) {
    saveItem(url);
  } else {
    toast("Upload a photo or paste an image URL.");
  }
});

document.addEventListener("click", e => {
  if (e.target.dataset.del) {
    const next = loadJSON("custom_products", []).filter(p => p.id !== e.target.dataset.del);
    saveJSON("custom_products", next);
    renderAdmin();
    toast("Removed");
  }
  if (e.target.dataset.hide) {
    const next = [...new Set([...getHiddenDefaults(), e.target.dataset.hide])];
    saveJSON("hidden_defaults", next);
    renderAdmin();
    toast("Hidden from shop");
  }
  if (e.target.dataset.restore) {
    const next = getHiddenDefaults().filter(id => id !== e.target.dataset.restore);
    saveJSON("hidden_defaults", next);
    renderAdmin();
    toast("Restored to shop");
  }
});

showProducts(); showCart(); saveCart(); orderBar();
