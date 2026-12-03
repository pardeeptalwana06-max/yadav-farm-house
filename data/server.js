
const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 5000;

const storePath = path.join(__dirname, "store.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));

function readStore() {
    return JSON.parse(fs.readFileSync(storePath, "utf8"));
}

function saveStore(data) {
    fs.writeFileSync(storePath, JSON.stringify(data, null, 2));
}

// Home API
app.get("/api", (req, res) => {
    res.json({
        success: true,
        message: "YADAV FARM HOUSE Backend Running!"
    });
});

// Products API
app.get("/api/products", (req, res) => {
    const store = readStore();

    res.json({
        success: true,
        products: store.products
    });
});

// Create Order
app.post("/api/orders", (req, res) => {
    try {
        const { customerName, phone, address, items } = req.body;

        if (!customerName || !phone || !address ||
            !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please enter all customer details and products."
            });
        }

        const store = readStore();
        const orderItems = [];

        for (const item of items) {
            const product = store.products.find(
                p => p.id === Number(item.productId)
            );

            const quantity = Number(item.quantity);

            if (!product || !Number.isFinite(quantity) || quantity <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid product or quantity."
                });
            }

            orderItems.push({
                productId: product.id,
                productName: product.name,
                quantity,
                rate: Number(product.rate),
                unit: product.unit
            });
        }

        const total = orderItems.reduce(
            (sum, item) => sum + item.rate * item.quantity,
            0
        );

        const order = {
            id: Date.now(),
            customerName,
            phone,
            address,
            items: orderItems,
            total,
            status: "Pending",
            createdAt: new Date().toISOString()
        };

        store.orders.push(order);
        saveStore(store);

        res.status(201).json({
            success: true,
            message: "Order created successfully!",
            order
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Server error."
        });
    }
});

// Start Server
app.listen(PORT, () => {
    console.log(`YADAV FARM HOUSE running at http://localhost:${PORT}`);
});

