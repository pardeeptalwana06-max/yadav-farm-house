
let products = [];
let cart = [];
let language = "hi";

const icons = ["🌾", "🌼", "🌿", "☁️", "🫘", "🌱", "🌾"];

async function loadProducts() {
  try {
    const response = await fetch("/api/products");
    if (!response.ok) throw new Error("Products unavailable");

    const data = await response.json();
products = Array.isArray(data) ? data : data.products;

    renderProducts();
  } catch (error) {
    document.getElementById("productGrid").textContent =
      "Products load नहीं हो पाए। Server चालू करें।";
  }
}

function renderProducts() {
  const grid = document.getElementById("productGrid");
  grid.innerHTML = "";

  products.forEach((p, index) => {
    const name = language === "hi" ? p.hindi : p.name;

    const card = document.createElement("div");
    card.className = "product-card";

    const icon = document.createElement("div");
    icon.className = "product-icon";
    icon.textContent = icons[index] || "🌾";

    const heading = document.createElement("h3");
    heading.textContent = name;

    const rate = document.createElement("p");
    rate.className = "product-rate";
    rate.textContent = p.rate > 0
      ? `₹${p.rate.toLocaleString("en-IN")} / Quintal`
      : "Price not available";

    const input = document.createElement("input");
    input.type = "number";
    input.min = "0.01";
    input.max = "100000";
    input.step = "0.01";
    input.placeholder = "Quantity in KG";

    const button = document.createElement("button");
    button.className = "main-btn";
    button.textContent = language === "hi" ? "कार्ट में डालें" : "Add to Cart";

    button.addEventListener("click", () => {
      const kg = Number(input.value);

      if (!Number.isFinite(kg) || kg <= 0 || kg > 10000000) {
        alert("Please enter a valid quantity in KG.");
        return;
      }

      if (p.rate <= 0) {
        alert("इस उत्पाद की कीमत अभी उपलब्ध नहीं है।");
        return;
      }

      addToCart(p.id, kg / 100);
      input.value = "";
    });

    card.append(icon, heading, rate, input, button);
    grid.appendChild(card);
  });
}

function addToCart(id, quantity) {
  const existing = cart.find(item => item.id === id);

  if (existing) {
    existing.quantity += quantity;
  } else {
    cart.push({ id, quantity });
  }

  renderCart();
}

function getTotal() {
  return cart.reduce((sum, item) => {
    const p = products.find(x => x.id === item.id);
    return sum + (p ? p.rate * item.quantity : 0);
  }, 0);
}

function renderCart() {
  document.getElementById("cartCount").textContent =
    cart.reduce((sum, item) => sum + 1, 0);

  const container = document.getElementById("cartItems");
  container.innerHTML = "";

  cart.forEach(item => {
    const p = products.find(x => x.id === item.id);
    if (!p) return;

    const div = document.createElement("div");
    div.className = "cart-item";

    const heading = document.createElement("strong");
    heading.textContent = `${p.hindi} (${p.name})`;

    const details = document.createElement("p");
    details.textContent =
      `${(item.quantity * 100).toFixed(2)} KG | ₹${(p.rate * item.quantity).toFixed(2)}`;

    const remove = document.createElement("button");
    remove.textContent = "Remove";
    remove.onclick = () => {
      cart = cart.filter(x => x.id !== item.id);
      renderCart();
    };

    div.append(heading, details, remove);
    container.appendChild(div);
  });

  document.getElementById("cartTotal").textContent =
    getTotal().toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function openCart() {
  document.getElementById("cartPanel").classList.add("active");
  document.getElementById("cartOverlay").classList.add("active");
}

function closeCart() {
  document.getElementById("cartPanel").classList.remove("active");
  document.getElementById("cartOverlay").classList.remove("active");
}

function openCheckout() {
  if (!cart.length) {
    alert("Your cart is empty!");
    return;
  }

  closeCart();
  document.getElementById("orderResult").textContent = "";
  document.getElementById("checkoutModal").classList.add("active");
}

function closeCheckout() {
  document.getElementById("checkoutModal").classList.remove("active");
}

document.getElementById("checkoutForm").addEventListener("submit", async e => {
  e.preventDefault();

  const form = e.target;
  const button = document.getElementById("placeOrder");
  const result = document.getElementById("orderResult");

  const formData = new FormData(form);

  const customer = {
    name: formData.get("name").trim(),
        phone: formData.get("phone").trim().replace(/[^\d+]/g, ""),
    address: formData.get("address").trim()
  };

    if (/^\+?91[6-9]\d{9}$/.test(customer.phone)) {
    customer.phone = customer.phone.replace(/^\+?91/, "");
  }

  if (!/^[6-9]\d{9}$/.test(customer.phone)) {
    alert("10 digit Indian mobile number likhein; +91 ke saath bhi chalega.");
    return;
  }

  button.disabled = true;
  button.textContent = "Placing Order...";

  try {
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
  customerName: customer.name,
  phone: customer.phone,
  address: customer.address,
  items: cart.map(item => ({
    productId: item.id,
    quantity: item.quantity
  }))
})
    });

    const data = await response.json();

    if (!response.ok) throw new Error(data.message || data.error || "Order failed");

    cart = [];
    renderCart();
    form.reset();

    
    button.style.display = "none";

form.style.display = "none";

result.className = "order-success";

result.innerHTML = `
  <div class="success-card">
    <div class="success-icon">✓</div>
    <h2>ORDER CONFIRMED!</h2>
    <p class="success-subtitle">Your order has been placed successfully.</p>

    <div class="success-details">
      <div>
        <span>Order ID</span>
        <strong>${data.order.id}</strong>
      </div>
      <div>
        <span>Total Amount</span>
        <strong>₹${Number(data.order.total).toLocaleString("en-IN")}</strong>
      </div>
    </div>

    <p class="thank-you">🌾 Thank you for choosing YADAV FARM HOUSE!</p>
    <p class="success-note">We appreciate your trust in us.</p>
  </div>
`;
button.style.display = "none";

  } catch (error) {
    result.textContent = error.message;
  } finally {
    button.disabled = false;

    if (button.style.display !== "none") {
      button.textContent = "Place Order";
    }
  }
});

document.getElementById("langBtn").addEventListener("click", () => {
  language = language === "hi" ? "en" : "hi";

  document.querySelectorAll("[data-hi]").forEach(el => {
    el.textContent = el.dataset[language];
  });

  document.getElementById("langBtn").textContent =
    language === "hi" ? "हिंदी" : "English";

  renderProducts();
});

loadProducts();
