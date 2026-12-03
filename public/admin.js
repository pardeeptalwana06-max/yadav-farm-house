
let token = "";

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`,
      ...(options.headers || {})
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }

  return data;
}

async function login() {
  const password = document.getElementById("password").value;
  const message = document.getElementById("loginMessage");

  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });

    const data = await response.json();

    if (!response.ok) throw new Error(data.error);

    token = data.token;

    document.getElementById("login").style.display = "none";
    document.getElementById("dashboard").style.display = "block";

    await loadProducts();
    await loadOrders();

  } catch (error) {
    message.textContent = error.message;
  }
}

async function loadProducts() {
  const products = await api("/api/products");
  const container = document.getElementById("products");

  container.innerHTML = "";

  products.forEach(p => {
    const row = document.createElement("div");
    row.style.padding = "12px";
    row.style.borderBottom = "1px solid #ddd";

    const name = document.createElement("strong");
    name.textContent = `${p.hindi} (${p.name})`;

    const input = document.createElement("input");
    input.type = "number";
    input.min = "0";
    input.max = "10000000";
    input.step = "0.01";
    input.value = p.rate;
    input.id = `rate-${p.id}`;

    const button = document.createElement("button");
    button.className = "main-btn";
    button.textContent = "Save Rate";

    button.onclick = async () => {
      try {
        const rate = Number(input.value);

        await api(`/api/admin/products/${p.id}`, {
          method: "PUT",
          body: JSON.stringify({ rate })
        });

        alert("Rate updated successfully!");
      } catch (error) {
        alert(error.message);
      }
    };

    row.append(name, document.createElement("br"), input, button);
    container.appendChild(row);
  });
}

async function loadOrders() {
  try {
    const orders = await api("/api/admin/orders");
    const container = document.getElementById("orders");

    container.innerHTML = "";

    if (!orders.length) {
      container.textContent = "No orders yet.";
      return;
    }

    orders.forEach(order => {
      const card = document.createElement("div");
      card.className = "order-card";

      const heading = document.createElement("h3");
      heading.textContent = order.id;

      const details = document.createElement("p");
      details.textContent =
        `Customer: ${order.customer.name} | Phone: ${order.customer.phone} | Address: ${order.customer.address}`;

      const items = document.createElement("p");
      items.textContent = order.items.map(item =>
        `${item.hindi}: ${(item.quantity * 100).toFixed(2)} KG`
      ).join(" | ");

      const total = document.createElement("strong");
      total.textContent =
        `Total: ₹${order.total.toLocaleString("en-IN")} | ${order.paymentMethod}`;

      const status = document.createElement("select");

      ["Pending", "Confirmed", "Delivered", "Cancelled"].forEach(value => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value;
        status.appendChild(option);
      });

      status.value = order.status;

      const save = document.createElement("button");
      save.className = "main-btn";
      save.textContent = "Update Status";

      save.onclick = async () => {
        try {
          await api(`/api/admin/orders/${order.id}`, {
            method: "PATCH",
            body: JSON.stringify({ status: status.value })
          });

          alert("Order status updated!");
          await loadOrders();
        } catch (error) {
          alert(error.message);
        }
      };

      card.append(heading, details, items, total,
        document.createElement("br"), status, save);

      container.appendChild(card);
    });

  } catch (error) {
    document.getElementById("orders").textContent = error.message;
  }
}

async function logout() {
  try {
    await api("/api/admin/logout", { method: "POST" });
  } catch {}

  token = "";
  document.getElementById("dashboard").style.display = "none";
  document.getElementById("login").style.display = "block";
  document.getElementById("password").value = "";
}
