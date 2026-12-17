// Chart for each feature page, keyed by route path. Sample data like the table rows
// (the real features will build `data` from the API). Each chart: type, title, series, data.
export const C = { green: "#34d399", blue: "#60a5fa", orange: "#fbbf24", red: "#f87171", violet: "#a78bfa", teal: "#2dd4bf" };

const one = (label, color = C.green) => [{ key: "v", label, color }];

export const CHARTS = {
  "/batches": {
    type: "bar", title: "Boxes by item", subtitle: "Quantity logged at intake", unit: " boxes",
    series: one("Boxes"),
    data: [{ name: "Fresh Milk", v: 100 }, { name: "Frozen Prawns", v: 80 }, { name: "Insulin", v: 40 }, { name: "Spinach", v: 30 }],
  },
  "/shipments": {
    type: "bar", title: "Shipments by status", subtitle: "All shipments", unit: "",
    series: one("Shipments", C.blue),
    data: [{ name: "Planned", v: 1 }, { name: "In transit", v: 1 }, { name: "Delivered", v: 2 }, { name: "Cancelled", v: 0 }],
  },
  "/temperature": {
    type: "area", title: "Recent readings", subtitle: "Recorded transit temperature", unit: " °C",
    series: one("Temperature", C.teal),
    data: [{ name: "Gate", v: 4 }, { name: "Tongi", v: 9.5 }, { name: "Mohakhali", v: 5 }, { name: "Gate (#2)", v: -18 }, { name: "Savar", v: -14 }],
  },
  "/storage": {
    type: "bar", title: "Capacity vs stock", subtitle: "Boxes per zone", unit: " boxes",
    series: [{ key: "cap", label: "Capacity", color: "#3f3f46" }, { key: "used", label: "In stock", color: C.green }],
    data: [
      { name: "Dairy", cap: 800, used: 310 }, { name: "Frozen", cap: 550, used: 230 }, { name: "Meat", cap: 600, used: 0 },
      { name: "Produce", cap: 700, used: 178 }, { name: "Ice cream", cap: 350, used: 0 }, { name: "Pharma", cap: 300, used: 40 },
    ],
  },
  "/suppliers": {
    type: "bar", title: "Batches supplied", subtitle: "Number of batches per supplier", unit: "",
    series: one("Batches", C.violet),
    data: [{ name: "Brac", v: 4 }, { name: "Kazi", v: 3 }, { name: "Aarong", v: 3 }, { name: "Square", v: 1 }],
  },
  "/fleet": {
    type: "bar", title: "Truck capacity", subtitle: "Boxes per truck", unit: " boxes",
    series: one("Capacity", C.blue),
    data: [{ name: "1001", v: 300 }, { name: "2002", v: 250 }, { name: "3003", v: 350 }, { name: "4004", v: 550 }],
  },
  "/stores": {
    type: "bar", title: "Orders per store", subtitle: "All time", unit: "",
    series: one("Orders", C.orange),
    data: [{ name: "Dhanmondi", v: 1 }, { name: "Gulshan", v: 1 }, { name: "Agrabad", v: 2 }],
  },
  "/orders": {
    type: "bar", title: "Orders by status", subtitle: "All stores", unit: "",
    series: one("Orders", C.orange),
    data: [{ name: "Pending", v: 2 }, { name: "Fulfilled", v: 1 }, { name: "Cancelled", v: 1 }],
  },
  "/restock": {
    type: "bar", title: "Boxes ordered", subtitle: "Per restock order", unit: " boxes",
    series: one("Boxes", C.teal),
    data: [{ name: "Spinach", v: 80 }, { name: "Beef", v: 50 }, { name: "Milk", v: 150 }, { name: "Fish", v: 60 }],
  },
  "/deliveries": {
    type: "bar", title: "Rejected boxes", subtitle: "Per delivered shipment", unit: " boxes",
    series: one("Rejected", C.red),
    data: [{ name: "Shipment #1", v: 30 }, { name: "Shipment #4", v: 12 }],
  },
  "/my-orders": {
    type: "bar", title: "My orders by status", subtitle: "Your stores", unit: "",
    series: one("Orders", C.orange),
    data: [{ name: "Pending", v: 2 }, { name: "Fulfilled", v: 1 }, { name: "Cancelled", v: 1 }],
  },
  "/reports/scorecard": {
    type: "bar", title: "Rejection rate", subtitle: "Lower is better", unit: " %",
    series: one("Rate", C.orange),
    data: [{ name: "Brac Fisheries", v: 18.8 }, { name: "Aarong Dairy", v: 17.1 }, { name: "Truck 1001", v: 18.8 }],
  },
  "/reports/expiring": {
    type: "bar", title: "Days until expiry", subtitle: "Negative = already expired", unit: " days",
    series: one("Days left", C.orange),
    data: [{ name: "Spinach", v: -1 }, { name: "Tomatoes", v: 2 }, { name: "Fresh Milk", v: 3 }, { name: "Butter", v: 4 }],
  },
};
