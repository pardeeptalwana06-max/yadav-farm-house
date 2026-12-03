const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 5000;
const storePath = path.join(__dirname, "store.json");
app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));
const adminTokens = new Map();
const allowedStatuses = new Set(["Pending", "Confirmed", "Delivered", "Cancelled"]);

function readStore() { return JSON.parse(fs.readFileSync(storePath, "utf8")); }
function saveStore(data) { fs.writeFileSync(storePath, JSON.stringify(data, null, 2)); }
function requireAdmin(req, res, next) {
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    const expiresAt = adminTokens.get(token);
    if (!token || !expiresAt || expiresAt < Date.now()) {
        adminTokens.delete(token);
        return res.status(401).json({ error: "Please log in again." });
    }
    next();
}
app.post("/api/admin/login", (req, res) => {
    const configuredPassword = process.env.ADMIN_PASSWORD;
    const password = String(req.body.password || "");
    if (!configuredPassword) return res.status(503).json({ error: "Admin password is not set on the website yet." });
    const supplied = Buffer.from(password);
    const expected = Buffer.from(configuredPassword);
    if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
        return res.status(401).json({ error: "Password is incorrect." });
    }
    const token = crypto.randomBytes(32).toString("hex");
    adminTokens.set(token, Date.now() + 12 * 60 * 60 * 1000);
    res.json({ token });
});
app.post("/api/admin/logout", requireAdmin, (req, res) => {
    adminTokens.delete(req.headers.authorization.replace(/^Bearer\s+/i, ""));
    res.json({ success: true });
});
app.get("/api/admin/orders", requireAdmin, (req, res) => {
    const store = readStore();
    const orders = Array.isArray(store.orders) ? store.orders : [];
    res.json(orders.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});
app.patch("/api/admin/orders/:id", requireAdmin, (req, res) => {
    const { status } = req.body;
    if (!allowedStatuses.has(status)) return res.status(400).json({ error: "Invalid order status." });
    const store = readStore();
    const order = (store.orders || []).find(item => String(item.id) === req.params.id);
    if (!order) return res.status(404).json({ error: "Order not found." });
    order.status = status;
    saveStore(store);
    res.json({ success: true, order });
});
app.get("/api", (req, res) => {
    res.json({ success: true, message: "YADAV FARM HOUSE Backend Running!" });
});
app.get("/api/products", (req, res) => {
    const store = readStore();
    res.json({ success: true, products: store.products });
});
app.post("/api/orders", (req, res) => {
    try {
        const { customerName, phone, address, items } = req.body;
        if (!customerName || !phone || !address || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ success: false, message: "Please enter all customer details and products." });
        }
        const store = readStore();
        const orderItems = [];
        for (const item of items) {
            const product = store.products.find(p => p.id === Number(item.productId));
            const quantity = Number(item.quantity);
            if (!product || !Number.isFinite(quantity) || quantity <= 0) {
                return res.status(400).json({ success: false, message: "Invalid product or quantity." });
            }
            orderItems.push({ productId: product.id, productName: product.name, quantity, rate: Number(product.rate), unit: product.unit });
        }
        const total = orderItems.reduce((sum, item) => sum + item.rate * item.quantity, 0);
        const order = { id: Date.now(), customerName, phone, address, items: orderItems, total, status: "Pending", createdAt: new Date().toISOString() };
        if (!Array.isArray(store.orders)) store.orders = [];
        store.orders.push(order);
        saveStore(store);
        res.status(201).json({ success: true, message: "Order created successfully!", order });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Server error." });
    }
});
app.listen(PORT, () => console.log("YADAV FARM HOUSE running at http://localhost:" + PORT));
