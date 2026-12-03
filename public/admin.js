let token = "";
async function api(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...(options.headers || {}) } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || data.message || "Request failed");
  return data;
}
async function login() {
  const message = document.getElementById("loginMessage");
  message.textContent = "";
  try {
    const data = await api("/api/admin/login", { method: "POST", body: JSON.stringify({ password: document.getElementById("password").value }) });
    token = data.token;
    document.getElementById("login").hidden = true;
    document.getElementById("dashboard").hidden = false;
    await loadOrders();
  } catch (error) { message.textContent = error.message; }
}
function addText(parent, tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.appendChild(element);
  return element;
}
async function loadOrders() {
  const container = document.getElementById("orders");
  container.textContent = "Orders load ho rahe hain…";
  try {
    const orders = await api("/api/admin/orders");
    container.replaceChildren();
    if (!orders.length) { container.textContent = "Abhi koi order nahi aaya."; return; }
    for (const order of orders) {
      const card = document.createElement("article");
      card.className = "order-card";
      addText(card, "h3", "Order #" + order.id);
      addText(card, "p", "Naam: " + (order.customerName || "—") + " | Mobile: " + (order.phone || "—"));
      addText(card, "p", "Pata: " + (order.address || "—"));
      const items = (order.items || []).map(item => item.productName + " — " + item.quantity + " " + (item.unit || "") + " × ₹" + Number(item.rate || 0)).join("; ");
      addText(card, "p", "Samaan: " + (items || "—"));
      addText(card, "strong", "Kul: ₹" + Number(order.total || 0).toLocaleString("en-IN"));
      addText(card, "p", "Samay: " + (order.createdAt ? new Date(order.createdAt).toLocaleString("en-IN") : "—"));
      const controls = document.createElement("div");
      controls.className = "status-controls";
      const select = document.createElement("select");
      for (const value of ["Pending", "Confirmed", "Delivered", "Cancelled"]) {
        const option = document.createElement("option");
        option.value = value; option.textContent = value; select.appendChild(option);
      }
      select.value = order.status || "Pending";
      const save = document.createElement("button");
      save.className = "main-btn"; save.textContent = "Status save karein";
      save.onclick = async () => {
        save.disabled = true;
        try {
          await api("/api/admin/orders/" + encodeURIComponent(order.id), { method: "PATCH", body: JSON.stringify({ status: select.value }) });
          await loadOrders();
        } catch (error) { alert(error.message); save.disabled = false; }
      };
      controls.append(select, save); card.appendChild(controls); container.appendChild(card);
    }
  } catch (error) { container.textContent = error.message; }
}
async function logout() {
  try { await api("/api/admin/logout", { method: "POST" }); } catch {}
  token = "";
  document.getElementById("dashboard").hidden = true;
  document.getElementById("login").hidden = false;
  document.getElementById("password").value = "";
}
document.getElementById("password").addEventListener("keydown", event => { if (event.key === "Enter") login(); });
