// 1. Put the WhatsApp number here, like 923001234567
const PHONE = "";

// 2. Add new products here. Put the photo in the images folder.
const products = [
  { id: "flower", name: "Flower drop earrings", cat: "Earrings", price: 800 },
  { id: "heart", name: "Crystal loop heart earrings", cat: "Earrings", price: 500 },
  { id: "brooch", name: "Beaded round brooch", cat: "Brooches", price: 600 }
];

const $ = s => document.querySelector(s);
let cart = {};
try { cart = JSON.parse(localStorage.getItem("cart")) || {}; } catch {}

function save() {
  try { localStorage.setItem("cart", JSON.stringify(cart)); } catch {}
  $("#count").textContent = Object.values(cart).reduce((a, b) => a + b, 0);
}
const items = () => products.filter(p => cart[p.id]);
const total = () => items().reduce((s, p) => s + p.price * cart[p.id], 0);
const whatsapp = text => window.open(`https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`, "_blank");

function showProducts(cat = "All") {
  const box = $("[data-list]");
  if (!box) return;
  box.innerHTML = products.filter(p => cat === "All" || p.cat === cat).map(p =>
    `<article><img src="images/${p.id}.jpg" alt="${p.name}"><h3>${p.name}</h3>
     <p>Rs ${p.price}</p><button data-add="${p.id}">Add to cart</button></article>`).join("");
}

function showCart() {
  if (!$("#cart")) return;
  $("#cart").innerHTML = items().map(p =>
    `<div class="row"><span>${p.name}<br>Rs ${p.price} x ${cart[p.id]}</span>
     <span><button data-less="${p.id}" aria-label="Remove one">−</button>
     <button data-add="${p.id}" aria-label="Add one">+</button></span></div>`).join("")
    || `<p>Your cart is empty. <a href="shop.html">Go to the shop</a></p>`;
  $("#total").textContent = "Total: Rs " + total();
}

document.addEventListener("click", e => {
  const { add, less, cat } = e.target.dataset;
  if (cat) showProducts(cat);
  if (add) { cart[add] = (cart[add] || 0) + 1; if (!$("#cart")) e.target.textContent = "Added. Add another"; }
  if (less && --cart[less] <= 0) delete cart[less];
  if (add || less) { save(); showCart(); }

  if (e.target.id === "confirm") {
    const name = $("#name").value.trim(), address = $("#address").value.trim();
    if (!items().length || !name || !address) return $("#msg").textContent = "Add an item, your name and address first.";
    whatsapp("Assalam o alaikum! My order:\n" + items().map(p => `${cart[p.id]} x ${p.name}`).join("\n") +
      `\nTotal: Rs ${total()}\nName: ${name}\nAddress: ${address}`);
  }
  if (e.target.id === "send") {
    const idea = $("#idea").value.trim();
    if (!idea) return $("#msg").textContent = "Write your idea first.";
    whatsapp(`Assalam o alaikum! Custom order from ${$("#cname").value.trim() || "a customer"}:\n${idea}`);
  }
});

showProducts(); showCart(); save();
