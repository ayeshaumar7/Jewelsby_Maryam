// 1. Put the WhatsApp number here, like 923001234567
const PHONE = "";

// 2. Default products (owner can also add more via admin.html)
const DEFAULT_PRODUCTS = [
  { id: "flower", name: "Flower drop earrings", cat: "Earrings", price: 800 },
  { id: "heart", name: "Crystal loop heart earrings", cat: "Earrings", price: 500 },
  { id: "brooch", name: "Beaded round brooch", cat: "Brooches", price: 600 }
];

// 3. Keep your original base64 IMG object right here:
const IMG = {
  flower: "PASTE_YOUR_FLOWER_BASE64_HERE",
  heart: "PASTE_YOUR_HEART_BASE64_HERE",
  brooch: "PASTE_YOUR_BROOCH_BASE64_HERE"
};

const $ = s => document.querySelector(s);
const safe = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

// Load products (default + owner-added items from localStorage)
function getCustomProducts() {
  try { return JSON.parse(localStorage.getItem("custom_products")) || []; } catch { return []; }
}
function saveCustomProducts(list) {
  localStorage.setItem("custom_products", JSON.stringify(list));
}
function getProducts() {
  return [...DEFAULT_PRODUCTS, ...getCustomProducts()];
}
const photo = p => p.img || IMG[p.id] || "";

// Load reviews (stored directly on the website via localStorage)
function getReviews() {
  try { return JSON.parse(localStorage.getItem("site_reviews")) || []; } catch { return []; }
}
function saveReviews(list) {
  localStorage.setItem("site_reviews", JSON.stringify(list));
}
const reviewsFor = id => getReviews().filter(r => r.product === id);

// Cart state
let cart = {};
try { cart = JSON.parse(localStorage.getItem("cart")) || {}; } catch {}
// Temporary quantity picker state on product cards (NOT added to cart until "Add to Cart" is clicked)
const pendingQty = {};

function saveCart() {
  try { localStorage.setItem("cart", JSON.stringify(cart)); } catch {}
  const countEl = $("#count");
  if (countEl) countEl.textContent = Object.values(cart).reduce((a, b) => a + b, 0);
}
const cartItems = () => getProducts().filter(p => cart[p.id]);
const cartTotal = () => cartItems().reduce((s, p) => s + Number(p.price) * cart[p.id], 0);
const whatsapp = text => window.open(`https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`, "_blank");

// Theme (Dark / Light mode)
const savedTheme = localStorage.getItem("theme") || "light";
document.documentElement.setAttribute("data-theme", savedTheme);

// Inject Sidebar Drawer, Toast, Order Bar & Review Dialog
document.body.insertAdjacentHTML("beforeend", `
  <div class="backdrop"></div>
  <aside class="side" aria-label="Navigation menu">
    <div class="side-head">
      <a class="brand" href="index.html"><b>m.</b> Maryam</a>
      <button class="icon-btn close-side" aria-label="Close menu">✕</button>
    </div>
    <a href="index.html">Home</a>
    <a href="shop.html">Shop</a>
    <a href="custom.html">Custom Order</a>
    <a href="cart.html">Cart</a>
    <a href="admin.html">Owner Panel</a>
    <a href="https://instagram.com/jewelsby.maryam" target="_blank" rel="noopener">Instagram ↗</a>
  </aside>
  <div class="toast" role="status"></div>
  <a class="btn bar" href="cart.html" hidden></a>
  <dialog id="review-dialog"></dialog>
`);

// Header enhancements: Menu button + Search bar + Theme toggle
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
      <input id="search" type="search" placeholder="Search earrings, brooches..." aria-label="Search products">
    </div>
  `);
  nav.insertAdjacentHTML("beforeend", `
    <button class="icon-btn theme-toggle" aria-label="Toggle dark mode">${savedTheme === "dark" ? "☀️" : "🌙"}</button>
  `);

  const searchInput = $("#search");
  searchInput.value = new URLSearchParams(location.search).get("q") || "";
  searchInput.addEventListener("input", () => showProducts());
  searchInput.addEventListener("keydown", e => {
    if (e.key === "Enter" && !location.pathname.endsWith("shop.html")) {
      location.href = "shop.html?q=" + encodeURIComponent(e.target.value);
    }
  });
}

// Sidebar & Theme events
const side = $(".side"), backdrop = $(".backdrop");
const toggleSide = open => {
  side.classList.toggle("open", open);
  backdrop.classList.toggle("open", open);
};
$(".open-side")?.addEventListener("click", () => toggleSide(true));
$(".close-side")?.addEventListener("click", () => toggleSide(false));
backdrop.addEventListener("click", () => toggleSide(false));

$(".theme-toggle")?.addEventListener("click", e => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("theme", next);
  e.currentTarget.textContent = next === "dark" ? "☀️" : "🌙";
});

// Toast & Floating Order Bar
function toast(text) {
  const t = $(".toast");
  t.textContent = text;
  t.style.display = "block";
  clearTimeout(t.timer);
  t.timer = setTimeout(() => t.style.display = "none", 2200);
}
function orderBar() {
  const n = cartItems().reduce((sum, p) => sum + cart[p.id], 0);
  const bar = $(".bar");
  bar.hidden = !n || !!$("#cart");
  bar.textContent = `Confirm Order (${n}) · Rs ${cartTotal()} →`;
}

// Render Products
let currentCat = "All";
function showProducts(cat = currentCat) {
  currentCat = cat;
  const box = $("[data-list]");
  if (!box) return;

  document.querySelectorAll(".chips button").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.cat === cat);
  });

  const q = ($("#search")?.value || "").trim().toLowerCase();
  const list = getProducts().filter(p =>
    (cat === "All" || p.cat === cat) &&
    `${p.name} ${p.cat}`.toLowerCase().includes(q)
  );

  box.innerHTML = list.map(p => {
    const qty = pendingQty[p.id] || 1;
    const revCount = reviewsFor(p.id).length;
    return `
      <article>
        <div class="img-wrap"><img src="${photo(p)}" alt="${safe(p.name)}"></div>
        <div class="card-meta">
          <span class="cat-tag">${safe(p.cat)}</span>
          <span class="price">Rs ${p.price}</span>
        </div>
        <h3>${safe(p.name)}</h3>
        <div class="qty-row">
          <div class="qty-picker">
            <button type="button" data-qdec="${p.id}" aria-label="Decrease quantity">−</button>
            <span id="pq-${p.id}">${qty}</span>
            <button type="button" data-qinc="${p.id}" aria-label="Increase quantity">+</button>
          </div>
          <button type="button" class="btn primary" data-add="${p.id}">Add to Cart</button>
        </div>
        <button type="button" class="link-btn" data-review="${p.id}">★ ${revCount} ${revCount === 1 ? "review" : "reviews"} · Write one</button>
      </article>
    `;
  }).join("") || `<p class="note" style="grid-column:1/-1">No items found matching your search.</p>`;
}

// Render Cart Page
function showCart() {
  const cartBox = $("#cart");
  if (!cartBox) return;
  const items = cartItems();
  cartBox.innerHTML = items.map(p => `
    <div class="row">
      <img src="${photo(p)}" alt="${safe(p.name)}">
      <div class="row-info">
        <strong>${safe(p.name)}</strong>
        <span>Rs ${p.price} × ${cart[p.id]} = Rs ${p.price * cart[p.id]}</span>
      </div>
      <div class="qty-picker">
        <button type="button" data-cless="${p.id}" aria-label="Remove one">−</button>
        <span>${cart[p.id]}</span>
        <button type="button" data-cadd="${p.id}" aria-label="Add one">+</button>
      </div>
    </div>
  `).join("") || `<p class="note">Your cart is empty. <a href="shop.html">Browse the shop</a></p>`;
  const totalEl = $("#total");
  if (totalEl) totalEl.textContent = "Total: Rs " + cartTotal();
}

// Reviews Modal (saved locally on the website)
function openReviews(id) {
  const p = getProducts().find(x => x.id === id);
  if (!p) return;
  const box = $("#review-dialog");
  const list = reviewsFor(id);
  box.innerHTML = `
    <h3>${safe(p.name)}</h3>
    <div class="review-list">
      ${list.map(r => `
        <div class="review-item">
          <div class="stars">${"★".repeat(r.stars)}${"☆".repeat(5 - r.stars)}</div>
          <p style="margin:4px 0">${safe(r.text)}</p>
          <small style="color:var(--muted)">— ${safe(r.name)}</small>
        </div>
      `).join("") || `<p class="note">No reviews yet. Be the first to review!</p>`}
    </div>
    <label class="field">Your name<input id="rname" type="text" placeholder="e.g. Ayesha"></label>
    <label class="field">Rating
      <select id="rstars">
        <option value="5">5 stars — Loved it</option>
        <option value="4">4 stars — Very nice</option>
        <option value="3">3 stars — Good</option>
        <option value="2">2 stars — Okay</option>
        <option value="1">1 star — Not satisfied</option>
      </select>
    </label>
    <label class="field">Your review<textarea id="rtext" rows="3" placeholder="Share your thoughts..."></textarea></label>
    <p id="rmsg" class="note" role="status"></p>
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:12px">
      <button type="button" class="btn ghost" id="rclose">Close</button>
      <button type="button" class="btn" id="rsend">Post Review</button>
    </div>
  `;
  $("#rclose").onclick = () => box.close();
  $("#rsend").onclick = () => {
    const name = $("#rname").value.trim();
    const text = $("#rtext").value.trim();
    if (!name || !text) return $("#rmsg").textContent = "Please write your name and review.";
    const all = getReviews();
    all.push({ product: id, name, stars: Number($("#rstars").value), text, date: new Date().toISOString() });
    saveReviews(all);
    showProducts();
    openReviews(id);
    toast("✓ Review posted on the website!");
  };
  box.showModal();
}

// Global Click Handler
document.addEventListener("click", e => {
  const { cat, qinc, qdec, add, cadd, cless, review } = e.target.dataset;

  if (cat) showProducts(cat);

  // Card quantity picker (does NOT add to cart yet)
  if (qinc) {
    pendingQty[qinc] = (pendingQty[qinc] || 1) + 1;
    const el = $("#pq-" + qinc);
    if (el) el.textContent = pendingQty[qinc];
  }
  if (qdec) {
    pendingQty[qdec] = Math.max(1, (pendingQty[qdec] || 1) - 1);
    const el = $("#pq-" + qdec);
    if (el) el.textContent = pendingQty[qdec];
  }

  // Explicit Add to Cart button
  if (add) {
    const qty = pendingQty[add] || 1;
    cart[add] = (cart[add] || 0) + qty;
    pendingQty[add] = 1;
    saveCart(); showProducts(); orderBar();
    toast(`✓ Added ${qty} to cart`);
  }

  // Cart page +/- buttons
  if (cadd) { cart[cadd] = (cart[cadd] || 0) + 1; saveCart(); showCart(); orderBar(); }
  if (cless) { if (--cart[cless] <= 0) delete cart[cless]; saveCart(); showCart(); orderBar(); }

  if (review) openReviews(review);

  // Confirm Order -> WhatsApp
  if (e.target.id === "confirm") {
    const name = $("#name").value.trim(), address = $("#address").value.trim();
    if (!cartItems().length || !name || !address) {
      return $("#msg").textContent = "Please add an item, your name, and delivery address first.";
    }
    whatsapp(
      "Assalam o alaikum! My order:\n" +
      cartItems().map(p => `${cart[p.id]} x ${p.name} (Rs ${p.price * cart[p.id]})`).join("\n") +
      `\n\nTotal: Rs ${cartTotal()}\nName: ${name}\nAddress: ${address}`
    );
  }

  // Custom Order -> WhatsApp
  if (e.target.id === "send") {
    const idea = $("#idea").value.trim();
    if (!idea) return $("#msg").textContent = "Please write your idea first.";
    whatsapp(`Assalam o alaikum! Custom order from ${$("#cname").value.trim() || "a customer"}:\n${idea}`);
  }
});

// 3D Photo Stack on Home Hero
const hero = $(".hero");
if (hero && !hero.querySelector(".stack")) {
  const top3 = getProducts().slice(0, 3);
  hero.insertAdjacentHTML("beforeend",
    `<div class="stack">${top3.map(p => `<img src="${photo(p)}" alt="${safe(p.name)}">`).join("")}</div>`
  );
}

// Smooth 3D Tilt on Product Cards
document.addEventListener("pointermove", e => {
  const card = e.target.closest("article");
  document.querySelectorAll("article").forEach(a => { if (a !== card) a.style.transform = ""; });
  if (!card || e.pointerType !== "mouse") return;
  const r = card.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5;
  const y = (e.clientY - r.top) / r.height - 0.5;
  card.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateY(-4px)`;
});

// Owner Panel (admin.html)
const adminForm = $("#admin-form");
function renderAdminList() {
  const listEl = $("#admin-list");
  if (!listEl) return;
  const custom = getCustomProducts();
  listEl.innerHTML = custom.map(p => `
    <div class="row">
      <img src="${photo(p)}" alt="${safe(p.name)}">
      <div class="row-info">
        <strong>${safe(p.name)}</strong>
        <span>${safe(p.cat)} · Rs ${p.price}</span>
      </div>
      <button type="button" class="btn ghost" data-del="${p.id}">Remove</button>
    </div>
  `).join("") || `<p class="note">No custom items added yet. Use the form above to add one.</p>`;
}

if (adminForm) {
  renderAdminList();
  adminForm.addEventListener("submit", e => {
    e.preventDefault();
    const name = $("#p-name").value.trim();
    const cat = $("#p-cat").value;
    const price = Number($("#p-price").value);
    const url = $("#p-url").value.trim();
    const file = $("#p-file").files[0];

    const addItem = imgData => {
      const id = "item_" + Date.now();
      const list = getCustomProducts();
      list.push({ id, name, cat, price, img: imgData });
      saveCustomProducts(list);
      adminForm.reset();
      renderAdminList();
      toast("✓ Product added to the shop!");
    };

    if (file) {
      const reader = new FileReader();
      reader.onload = () => addItem(reader.result);
      reader.readAsDataURL(file);
    } else if (url) {
      addItem(url);
    } else {
      toast("Please upload a photo or paste an image URL.");
    }
  });

  document.addEventListener("click", e => {
    const id = e.target.dataset.del;
    if (!id) return;
    saveCustomProducts(getCustomProducts().filter(p => p.id !== id));
    renderAdminList();
    toast("Item removed");
  });
}

showProducts();
showCart();
saveCart();
orderBar();
