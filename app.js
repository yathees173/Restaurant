const MENU_KEY = "restaurant-menu-v1";
const MENU_KEY_LEGACY = "restaurant-foods-v2";
const MENU_KEY_LEGACY2 = "restaurant-foods-v1";
const CART_KEY = "restaurant-cart-v1";
const BILL_SEQ_KEY = "restaurant-bill-seq-v1";
const ADMIN_KEY = "restaurant-admin-v1";

/** @typedef {{ id: string, name: string, price: number, imageUrl: string, createdAt: number, updatedAt: number }} Food */

const els = {
  foodList: document.getElementById("foodList"),
  emptyState: document.getElementById("emptyState"),
  countLabel: document.getElementById("countLabel"),
  searchInput: document.getElementById("searchInput"),
  clearCartBtn: document.getElementById("clearCartBtn"),
  resetMenuBtn: document.getElementById("resetMenuBtn"),
  seedBtn: document.getElementById("seedBtn"),
  adminToggleBtn: document.getElementById("adminToggleBtn"),
  adminPanel: document.getElementById("adminPanel"),
  menuForm: document.getElementById("menuForm"),
  editingId: document.getElementById("editingId"),
  nameInput: document.getElementById("nameInput"),
  priceInput: document.getElementById("priceInput"),
  imageInput: document.getElementById("imageInput"),
  saveItemBtn: document.getElementById("saveItemBtn"),
  cancelEditBtn: document.getElementById("cancelEditBtn"),
  cartList: document.getElementById("cartList"),
  cartEmpty: document.getElementById("cartEmpty"),
  cartCountLabel: document.getElementById("cartCountLabel"),
  customerInput: document.getElementById("customerInput"),
  tableInput: document.getElementById("tableInput"),
  discountInput: document.getElementById("discountInput"),
  cashInput: document.getElementById("cashInput"),
  subtotalValue: document.getElementById("subtotalValue"),
  totalValue: document.getElementById("totalValue"),
  balanceValue: document.getElementById("balanceValue"),
  placeOrderBtn: document.getElementById("placeOrderBtn"),
  printBtn: document.getElementById("printBtn"),
  receipt: document.getElementById("receipt"),
  receiptMeta: document.getElementById("receiptMeta"),
  receiptNo: document.getElementById("receiptNo"),
  receiptItems: document.getElementById("receiptItems"),
  receiptSubtotal: document.getElementById("receiptSubtotal"),
  receiptDiscount: document.getElementById("receiptDiscount"),
  receiptTotal: document.getElementById("receiptTotal"),
  contactForm: document.getElementById("contactForm"),
  contactStatus: document.getElementById("contactStatus"),
};

/** @type {{ menu: Food[], cart: Record<string, number>, search: string, admin: boolean }} */
const state = {
  menu: [],
  cart: {},
  search: "",
  admin: false,
};

function uid() {
  // Good enough for local-only CRUD demo
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function money(n) {
  const value = Number.isFinite(n) ? n : 0;
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "LKR" }).format(value);
}

function autoImageUrl(name) {
  const q = encodeURIComponent(`${name}, sri lankan food`);
  return `https://source.unsplash.com/featured/600x400?${q}`;
}

function safeUrl(url) {
  const u = String(url ?? "").trim();
  if (!u) return "";
  try {
    const parsed = new URL(u);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

function loadMenu() {
  try {
    const raw =
      localStorage.getItem(MENU_KEY) ??
      localStorage.getItem(MENU_KEY_LEGACY) ??
      localStorage.getItem(MENU_KEY_LEGACY2);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x === "object")
      .map((x) => ({
        id: String(x.id ?? uid()),
        name: String(x.name ?? "").trim(),
        price: Number(x.price ?? 0),
        imageUrl: safeUrl(x.imageUrl) || autoImageUrl(String(x.name ?? "Food")),
        createdAt: Number(x.createdAt ?? Date.now()),
        updatedAt: Number(x.updatedAt ?? Date.now()),
      }))
      .filter((x) => x.name.length > 0 && Number.isFinite(x.price) && x.price >= 0);
  } catch {
    return [];
  }
}

function saveMenu(menu) {
  localStorage.setItem(MENU_KEY, JSON.stringify(menu));
}

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    /** @type {Record<string, number>} */
    const out = {};
    for (const [k, v] of Object.entries(parsed)) {
      const n = Math.floor(Number(v));
      if (n > 0) out[String(k)] = n;
    }
    return out;
  } catch {
    return {};
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

function loadAdmin() {
  try {
    const raw = localStorage.getItem(ADMIN_KEY);
    return raw === "1";
  } catch {
    return false;
  }
}

function saveAdmin(next) {
  localStorage.setItem(ADMIN_KEY, next ? "1" : "0");
}

function setAdmin(next) {
  state.admin = Boolean(next);
  saveAdmin(state.admin);
  if (els.adminToggleBtn) {
    els.adminToggleBtn.setAttribute("aria-pressed", state.admin ? "true" : "false");
    els.adminToggleBtn.textContent = state.admin ? "Admin: On" : "Admin: Off";
  }
  if (els.adminPanel) els.adminPanel.hidden = !state.admin;
  renderMenu();
}

function cartCount() {
  return Object.values(state.cart).reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
}

function findFood(id) {
  return state.menu.find((f) => f.id === id) ?? null;
}

function setCartQty(id, next) {
  const qty = Math.max(0, Math.floor(Number(next)));
  if (qty <= 0) delete state.cart[id];
  else state.cart[id] = qty;
  saveCart(state.cart);
  renderCart();
  renderMenu(); // update badges
  renderTotals();
}

function addToCart(id) {
  const current = state.cart[id] ?? 0;
  setCartQty(id, current + 1);
}

function lineSubtotal(food, qty) {
  return (Number(food.price) || 0) * (Number(qty) || 0);
}

function subtotal() {
  let sum = 0;
  for (const [id, qty] of Object.entries(state.cart)) {
    const food = findFood(id);
    if (!food) continue;
    sum += lineSubtotal(food, qty);
  }
  return sum;
}

function discount() {
  const d = Number(els.discountInput.value);
  return Number.isFinite(d) ? Math.max(0, d) : 0;
}

function total() {
  return Math.max(0, subtotal() - discount());
}

function cash() {
  const c = Number(els.cashInput.value);
  return Number.isFinite(c) ? Math.max(0, c) : 0;
}

function balance() {
  return cash() - total();
}

function filteredMenu() {
  const q = state.search.trim().toLowerCase();
  if (!q) return state.menu;
  return state.menu.filter((f) => f.name.toLowerCase().includes(q));
}

function clearEditForm() {
  if (!els.menuForm) return;
  els.editingId.value = "";
  els.nameInput.value = "";
  els.priceInput.value = "";
  els.imageInput.value = "";
  els.saveItemBtn.textContent = "Add Item";
  els.cancelEditBtn.hidden = true;
}

function startEdit(food) {
  setAdmin(true);
  els.editingId.value = food.id;
  els.nameInput.value = food.name;
  els.priceInput.value = String(Math.round(Number(food.price) || 0));
  els.imageInput.value = food.imageUrl || "";
  els.saveItemBtn.textContent = "Save Changes";
  els.cancelEditBtn.hidden = false;
  els.nameInput.focus();
}

function upsertFood({ id, name, price, imageUrl }) {
  const now = Date.now();
  const cleanName = String(name ?? "").trim();
  const cleanPrice = Math.round(Number(price));
  const cleanImageUrl = safeUrl(imageUrl) || (cleanName ? autoImageUrl(cleanName) : "");
  if (!cleanName) throw new Error("Name is required.");
  if (!Number.isFinite(cleanPrice) || cleanPrice < 0) throw new Error("Price must be a valid number.");

  const existing = state.menu.find((f) => f.id === id) ?? null;
  if (existing) {
    existing.name = cleanName;
    existing.price = cleanPrice;
    existing.imageUrl = cleanImageUrl;
    existing.updatedAt = now;
  } else {
    state.menu.unshift({
      id: id || uid(),
      name: cleanName,
      price: cleanPrice,
      imageUrl: cleanImageUrl,
      createdAt: now,
      updatedAt: now,
    });
  }

  saveMenu(state.menu);
  renderMenu();
  renderCart();
  renderTotals();
}

function deleteFood(id) {
  const food = findFood(id);
  if (!food) return;
  const ok = confirm(`Delete "${food.name}" from the menu?`);
  if (!ok) return;

  state.menu = state.menu.filter((f) => f.id !== id);
  delete state.cart[id];
  saveMenu(state.menu);
  saveCart(state.cart);
  clearEditForm();
  renderMenu();
  renderCart();
  renderTotals();
}

function renderMenu() {
  const foods = filteredMenu();
  els.foodList.innerHTML = "";
  els.emptyState.hidden = state.menu.length !== 0;

  const countText =
    state.menu.length === 1 ? "1 item" : `${state.menu.length.toLocaleString()} items`;
  const searchSuffix = state.search.trim()
    ? ` • ${foods.length} match${foods.length === 1 ? "" : "es"}`
    : "";
  els.countLabel.textContent = countText + searchSuffix;

  for (const food of foods) {
    const li = document.createElement("li");
    li.className = "item";

    const img = document.createElement("img");
    img.className = "item__img";
    img.alt = food.name;
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";
    img.src = food.imageUrl || autoImageUrl(food.name);
    img.addEventListener("error", () => {
      img.src = autoImageUrl(food.name);
    });

    const body = document.createElement("div");
    body.className = "item__body";

    const top = document.createElement("div");
    top.className = "item__top";

    const meta = document.createElement("div");
    meta.style.minWidth = "0";

    const name = document.createElement("p");
    name.className = "item__name";
    name.textContent = food.name;

    const price = document.createElement("p");
    price.className = "item__price";
    price.textContent = money(food.price);

    meta.appendChild(name);
    meta.appendChild(price);

    const inCart = state.cart[food.id] ?? 0;
    const badge = document.createElement("div");
    badge.className = "badge";
    badge.textContent = String(inCart);
    badge.hidden = inCart <= 0;

    top.appendChild(meta);
    top.appendChild(badge);

    const actions = document.createElement("div");
    actions.className = "item__actions";

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "btn btn--primary";
    addBtn.textContent = "Add";
    addBtn.addEventListener("click", () => addToCart(food.id));

    actions.appendChild(addBtn);

    if (state.admin) {
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn--ghost";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => startEdit(food));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn--danger";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => deleteFood(food.id));

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
    }

    body.appendChild(top);
    body.appendChild(actions);

    li.appendChild(img);
    li.appendChild(body);

    els.foodList.appendChild(li);
  }
}

function renderCart() {
  els.cartList.innerHTML = "";
  const count = cartCount();
  els.cartCountLabel.textContent = count === 1 ? "1 item" : `${count} items`;
  els.cartEmpty.hidden = count !== 0;

  const entries = Object.entries(state.cart)
    .map(([id, qty]) => ({ food: findFood(id), id, qty }))
    .filter((x) => x.food);

  for (const { food, id, qty } of entries) {
    const li = document.createElement("li");
    li.className = "cartItem";

    const left = document.createElement("div");

    const name = document.createElement("p");
    name.className = "cartItem__name";
    name.textContent = food.name;

    const meta = document.createElement("p");
    meta.className = "cartItem__meta";
    meta.textContent = `${money(food.price)} × ${qty}`;

    left.appendChild(name);
    left.appendChild(meta);

    const right = document.createElement("div");
    right.className = "cartItem__right";

    const lineTotal = document.createElement("div");
    lineTotal.className = "cartItem__lineTotal";
    lineTotal.textContent = money(lineSubtotal(food, qty));

    const stepper = document.createElement("div");
    stepper.className = "qty";

    const minus = document.createElement("button");
    minus.type = "button";
    minus.className = "btn qty__btn";
    minus.textContent = "−";
    minus.addEventListener("click", () => setCartQty(id, qty - 1));

    const value = document.createElement("div");
    value.className = "qty__value";
    value.textContent = String(qty);

    const plus = document.createElement("button");
    plus.type = "button";
    plus.className = "btn qty__btn";
    plus.textContent = "+";
    plus.addEventListener("click", () => setCartQty(id, qty + 1));

    stepper.appendChild(minus);
    stepper.appendChild(value);
    stepper.appendChild(plus);

    right.appendChild(lineTotal);
    right.appendChild(stepper);

    li.appendChild(left);
    li.appendChild(right);
    els.cartList.appendChild(li);
  }
}

function renderTotals() {
  els.subtotalValue.textContent = money(subtotal());
  els.totalValue.textContent = money(total());
  els.balanceValue.textContent = money(balance());
}

function seed() {
  const now = Date.now();
  const samples = [
    { name: "Chicken Kottu Roti", price: 1450, imageUrl: autoImageUrl("Chicken Kottu") },
    { name: "Egg Hoppers (2)", price: 520, imageUrl: autoImageUrl("Egg hoppers") },
    { name: "Rice & Curry", price: 1250, imageUrl: autoImageUrl("Rice and curry") },
    { name: "Fish Ambul Thiyal", price: 1650, imageUrl: autoImageUrl("Fish ambul thiyal") },
    { name: "Pol Sambol", price: 260, imageUrl: autoImageUrl("Pol sambol") },
    { name: "Watalappan", price: 650, imageUrl: autoImageUrl("Watalappan dessert") },
    { name: "Sri Lankan Milk Tea", price: 350, imageUrl: autoImageUrl("Sri lankan milk tea") },
  ].map((s, i) => ({
    id: uid(),
    name: s.name,
    price: s.price,
    imageUrl: s.imageUrl,
    createdAt: now - (i + 1) * 1000,
    updatedAt: now - (i + 1) * 1000,
  }));

  const existingNames = new Set(state.menu.map((f) => f.name.toLowerCase()));
  const toAdd = samples.filter((s) => !existingNames.has(s.name.toLowerCase()));

  state.menu = [...toAdd, ...state.menu];
  saveMenu(state.menu);
  renderMenu();
}

function clearCart() {
  const ok = confirm("Clear cart?");
  if (!ok) return;
  state.cart = {};
  saveCart(state.cart);
  renderCart();
  renderMenu();
  renderTotals();
}

function resetMenu() {
  const ok = confirm("Reset menu items?");
  if (!ok) return;
  state.menu = [];
  saveMenu(state.menu);
  state.search = "";
  els.searchInput.value = "";
  clearEditForm();
  renderMenu();
  renderCart();
  renderTotals();
}

function nextBillNo() {
  const current = Math.floor(Number(localStorage.getItem(BILL_SEQ_KEY) ?? "0"));
  const next = (Number.isFinite(current) ? current : 0) + 1;
  localStorage.setItem(BILL_SEQ_KEY, String(next));
  return String(next).padStart(4, "0");
}

function placeOrder() {
  const count = cartCount();
  if (count === 0) {
    alert("Cart is empty.");
    return;
  }

  const billNo = nextBillNo();
  const now = new Date();
  const customer = els.customerInput.value.trim();
  const table = els.tableInput.value.trim();

  els.receiptNo.textContent = `BILL #${billNo}`;
  els.receiptMeta.textContent = `${now.toLocaleString()}${table ? ` • Table ${table}` : ""}${customer ? ` • ${customer}` : ""}`;

  els.receiptItems.innerHTML = "";
  for (const [id, qty] of Object.entries(state.cart)) {
    const food = findFood(id);
    if (!food) continue;
    const row = document.createElement("div");
    row.className = "receiptRow";
    row.innerHTML = `<strong>${food.name}</strong><span>${money(food.price)} × ${qty} = ${money(
      lineSubtotal(food, qty),
    )}</span>`;
    els.receiptItems.appendChild(row);
  }

  els.receiptSubtotal.textContent = money(subtotal());
  els.receiptDiscount.textContent = money(discount());
  els.receiptTotal.textContent = money(total());

  els.receipt.hidden = false;
}

function init() {
  state.menu = loadMenu();
  saveMenu(state.menu);
  state.cart = loadCart();
  state.admin = loadAdmin();
  setAdmin(state.admin);

  els.searchInput.addEventListener("input", () => {
    state.search = els.searchInput.value;
    renderMenu();
  });
  els.seedBtn.addEventListener("click", seed);
  els.clearCartBtn.addEventListener("click", clearCart);
  els.resetMenuBtn.addEventListener("click", resetMenu);
  els.discountInput.addEventListener("input", renderTotals);
  els.cashInput.addEventListener("input", renderTotals);
  els.placeOrderBtn.addEventListener("click", placeOrder);
  els.printBtn.addEventListener("click", () => {
    if (els.receipt.hidden) placeOrder();
    window.print();
  });

  if (els.adminToggleBtn) {
    els.adminToggleBtn.addEventListener("click", () => setAdmin(!state.admin));
  }

  if (els.menuForm) {
    els.menuForm.addEventListener("submit", (e) => {
      e.preventDefault();
      try {
        upsertFood({
          id: els.editingId.value.trim(),
          name: els.nameInput.value,
          price: els.priceInput.value,
          imageUrl: els.imageInput.value,
        });
        clearEditForm();
      } catch (err) {
        alert(err instanceof Error ? err.message : "Could not save item.");
      }
    });
  }

  if (els.cancelEditBtn) {
    els.cancelEditBtn.addEventListener("click", clearEditForm);
  }

  if (els.contactForm) {
    els.contactForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = String(document.getElementById("contactName")?.value ?? "").trim();
      els.contactStatus.textContent = name ? `Thanks, ${name}! Message saved (demo).` : "Thanks! Message saved (demo).";
      setTimeout(() => {
        els.contactStatus.textContent = "";
      }, 4000);
      els.contactForm.reset();
    });
  }

  renderMenu();
  renderCart();
  renderTotals();
}

init();

