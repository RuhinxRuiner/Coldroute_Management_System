// One entry per sidebar item. `perm` matches Permission.type in the database,
// so the sidebar only shows what the signed-in role is allowed to see.
// `rows` are SAMPLE rows copied from the seed data - the real features will
// replace them later by calling the Python API.
import {
  Award, Building2, ClipboardList, LayoutGrid, Package, PackageCheck, RefreshCw,
  Route, ShoppingCart, Snowflake, Store, Thermometer, Timer, TrendingDown, Truck, Users,
} from "lucide-react";

export const MODULES = [
  { perm: "dashboard.view", path: "/", label: "Dashboard", icon: LayoutGrid, group: "Overview" },

  {
    perm: "batches.manage", path: "/batches", label: "Cargo Batches", icon: Package, group: "Warehouse",
    subtitle: "Log intake and assign cold storage", action: "Log intake", endpoint: "/intake",
    columns: [
      { key: "id", label: "Batch" }, { key: "item", label: "Item" }, { key: "qty", label: "Boxes" },
      { key: "temp", label: "Safe range" }, { key: "expiry", label: "Expires" }, { key: "zone", label: "Zone" },
    ],
    rows: [
      { id: "#1", item: "Fresh Milk", qty: 100, temp: "2 to 6 °C", expiry: "in 3 days", zone: "Dairy Zone" },
      { id: "#3", item: "Frozen Prawns", qty: 80, temp: "-22 to -15 °C", expiry: "in 60 days", zone: "Frozen Zone" },
      { id: "#7", item: "Insulin Vials", qty: 40, temp: "2 to 8 °C", expiry: "in 90 days", zone: "Pharma Zone" },
      { id: "#11", item: "Spinach", qty: 30, temp: "4 to 10 °C", expiry: "yesterday", zone: "Fresh Produce Zone" },
    ],
  },
  {
    perm: "shipments.manage", path: "/shipments", label: "Shipments", icon: Route, group: "Warehouse",
    subtitle: "Build FEFO shipments and dispatch them", action: "New shipment", endpoint: "/shipments/new",
    columns: [
      { key: "id", label: "Shipment" }, { key: "store", label: "Store" }, { key: "truck", label: "Truck" },
      { key: "eta", label: "Expected" }, { key: "status", label: "Status", type: "badge" },
    ],
    rows: [
      { id: "#2", store: "FreshMart Gulshan", truck: "DHAKA-METRO-11-2002", eta: "in 6 hours", status: "IN_TRANSIT" },
      { id: "#3", store: "FreshMart Agrabad", truck: "DHAKA-METRO-11-3003", eta: "in 2 days", status: "PLANNED" },
      { id: "#4", store: "FreshMart Gulshan", truck: "DHAKA-METRO-11-1001", eta: "4 days ago", status: "DELIVERED" },
      { id: "#1", store: "FreshMart Dhanmondi", truck: "DHAKA-METRO-11-1001", eta: "10 days ago", status: "DELIVERED" },
    ],
  },
  {
    perm: "temperature.record", path: "/temperature", label: "Temperature", icon: Thermometer, group: "Warehouse",
    subtitle: "Record transit readings at checkpoints", action: "Record reading",
    columns: [
      { key: "ship", label: "Shipment" }, { key: "where", label: "Checkpoint" },
      { key: "temp", label: "Reading" }, { key: "alert", label: "Alert", type: "badge" },
    ],
    rows: [
      { ship: "#2", where: "Savar Checkpoint", temp: "-14 °C", alert: "MINOR" },
      { ship: "#2", where: "Warehouse Gate", temp: "-18 °C", alert: "NONE" },
      { ship: "#1", where: "Tongi Checkpoint", temp: "9.5 °C", alert: "CRITICAL" },
      { ship: "#4", where: "Gulshan Checkpoint", temp: "7.5 °C", alert: "MINOR" },
    ],
  },
  {
    perm: "storage.manage", path: "/storage", label: "Cold Storage", icon: Snowflake, group: "Warehouse",
    subtitle: "Temperature zones and capacity", action: "Add zone",
    columns: [
      { key: "zone", label: "Zone" }, { key: "temp", label: "Set temp" }, { key: "cap", label: "Capacity (boxes)" },
    ],
    rows: [
      { zone: "Dairy Zone", temp: "4 °C", cap: 800 }, { zone: "Frozen Zone", temp: "-18 °C", cap: 550 },
      { zone: "Meat Zone", temp: "-20 °C", cap: 600 }, { zone: "Fresh Produce Zone", temp: "6 °C", cap: 700 },
      { zone: "Icecream Zone", temp: "-25 °C", cap: 350 }, { zone: "Pharma Zone", temp: "5 °C", cap: 300 },
    ],
  },
  {
    perm: "suppliers.manage", path: "/suppliers", label: "Suppliers", icon: Building2, group: "Warehouse",
    subtitle: "Companies that supply your stock", action: "Add supplier",
    columns: [{ key: "name", label: "Company" }, { key: "email", label: "Email" }],
    rows: [
      { name: "Kazi Farms", email: "info@kazifarms.com" }, { name: "PRAN Dairy Ltd.", email: "pranexp@prangroup.com" },
      { name: "Arla Foods Bangladesh Ltd.", email: "supply@arlafoods.com" }, { name: "Igloo Dairy Ltd.", email: "delifrost.igloo@amlbd.com" },
    ],
  },
  {
    perm: "fleet.manage", path: "/fleet", label: "Fleet", icon: Truck, group: "Warehouse",
    subtitle: "Trucks and their drivers", action: "Add truck",
    columns: [
      { key: "plate", label: "Licence plate" }, { key: "cap", label: "Capacity (boxes)" },
      { key: "driver", label: "Driver" }, { key: "phone", label: "Phone" },
    ],
    rows: [
      { plate: "DHAKA-METRO-11-1001", cap: 300, driver: "Ripon Mia", phone: "01711000001" },
      { plate: "DHAKA-METRO-11-2002", cap: 250, driver: "Zamil Mia", phone: "01711000002" },
      { plate: "DHAKA-METRO-11-3003", cap: 350, driver: "Aman Mia", phone: "01711000003" },
      { plate: "DHAKA-METRO-11-4004", cap: 550, driver: "Abdul Chacha", phone: "01711000004" },
    ],
  },
  {
    perm: "stores.manage", path: "/stores", label: "Retail Stores", icon: Store, group: "Warehouse",
    subtitle: "Stores that receive deliveries", action: "Add store",
    columns: [{ key: "name", label: "Store" }, { key: "city", label: "City" }, { key: "mgr", label: "Manager" }],
    rows: [
      { name: "FreshMart Dhanmondi", city: "Dhaka", mgr: "Shahriar Hossain" }, { name: "FreshMart Agrabad", city: "Chattogram", mgr: "Shahriar Hossain" },
      { name: "Shwapno Uttara", city: "Dhaka", mgr: "Abu Bakar" },
    ],
  },
  {
    perm: "orders.view_all", path: "/orders", label: "All Orders", icon: ClipboardList, group: "Warehouse",
   subtitle: "Every order placed by every store", action: null, endpoint: "/orders",
    columns: [
      { key: "id", label: "Order" }, { key: "store", label: "Store" }, { key: "date", label: "Placed" },
      { key: "status", label: "Status", type: "badge" },
    ],
    rows: [
      { id: "#2", store: "FreshMart Gulshan", date: "1 day ago", status: "PENDING" },
      { id: "#3", store: "FreshMart Agrabad", date: "2 days ago", status: "PENDING" },
      { id: "#4", store: "FreshMart Agrabad", date: "5 days ago", status: "CANCELLED" },
      { id: "#1", store: "FreshMart Dhanmondi", date: "12 days ago", status: "FULFILLED" },
    ],
  },
  {
    perm: "restock.manage", path: "/restock", label: "Restocking", icon: RefreshCw, group: "Warehouse",
    subtitle: "Order more stock from suppliers", action: "New restock", endpoint: "/restock",
    columns: [
      { key: "item", label: "Item" }, { key: "boxes", label: "Boxes" }, { key: "cost", label: "Unit cost" },
      { key: "supplier", label: "Supplier" }, { key: "status", label: "Status", type: "badge" },
    ],
    rows: [
      { item: "Spinach", boxes: 80, cost: "৳9", supplier: "Aarong Dairy", status: "PENDING" },
      { item: "Beef Cuts", boxes: 50, cost: "৳200", supplier: "Brac Fisheries", status: "PENDING" },
      { item: "Fresh Milk", boxes: 150, cost: "৳20", supplier: "Brac Fisheries", status: "RECEIVED" },
      { item: "Frozen Fish", boxes: 60, cost: "৳35", supplier: "Kazi Farms", status: "CANCELLED" },
    ],
  },

  {
    perm: "deliveries.inspect", path: "/deliveries", label: "Inspect Deliveries", icon: PackageCheck, group: "Store",
    subtitle: "Check arrivals and record rejected boxes", action: null,
    columns: [
      { key: "ship", label: "Shipment" }, { key: "store", label: "Store" }, { key: "arrived", label: "Arrived" },
      { key: "status", label: "Status", type: "badge" },
    ],
    rows: [
      { ship: "#2", store: "FreshMart Gulshan", arrived: "expected in 6 hours", status: "IN_TRANSIT" },
      { ship: "#4", store: "FreshMart Gulshan", arrived: "4 days ago", status: "DELIVERED" },
      { ship: "#1", store: "FreshMart Dhanmondi", arrived: "10 days ago", status: "DELIVERED" },
    ],
  },
  {
    perm: "orders.place", path: "/my-orders", label: "My Orders", icon: ShoppingCart, group: "Store",
    subtitle: "Place and cancel orders for your stores", action: "Place order", endpoint: "/my-orders",
    columns: [
      { key: "id", label: "Order" }, { key: "store", label: "Store" }, { key: "items", label: "Items" },
      { key: "status", label: "Status", type: "badge" },
    ],
    rows: [
      { id: "#2", store: "FreshMart Gulshan", items: "Cheese Blocks ×40, Butter ×20", status: "PENDING" },
      { id: "#3", store: "FreshMart Agrabad", items: "Insulin ×10", status: "PENDING" },
      { id: "#1", store: "FreshMart Dhanmondi", items: "Fresh Milk ×100, Yogurt ×60", status: "FULFILLED" },
    ],
  },

  {
    perm: "reports.loss", path: "/reports/loss", label: "Spoilage Loss", icon: TrendingDown, group: "Reports",
    subtitle: "Spoilage cost and who is liable", action: null,
    endpoint: "/reports/loss", // data, columns and chart come from the Python API
  },
  {
    perm: "reports.scorecard", path: "/reports/scorecard", label: "Scorecard", icon: Award, group: "Reports",
    subtitle: "Supplier and truck performance", action: null, endpoint: "/reports/scorecard",
    columns: [
      { key: "name", label: "Name" }, { key: "kind", label: "Type" }, { key: "ship", label: "Shipments" },
      { key: "rate", label: "Rejection rate" },
    ],
    rows: [
      { name: "Brac Fisheries", kind: "Supplier", ship: 2, rate: "18.8%" },
      { name: "Aarong Dairy", kind: "Supplier", ship: 1, rate: "17.1%" },
      { name: "DHAKA-METRO-11-1001", kind: "Truck", ship: 2, rate: "18.8%" },
    ],
  },
  {
    perm: "reports.expiring", path: "/reports/expiring", label: "Expiring Stock", icon: Timer, group: "Reports",
    subtitle: "Stock close to expiry and markdown suggestions", action: null, endpoint: "/reports/expiring",
    columns: [
      { key: "item", label: "Item" }, { key: "qty", label: "Boxes" }, { key: "expiry", label: "Expires" },
      { key: "mark", label: "Suggested markdown", type: "badge" },
    ],
    rows: [
      { item: "Spinach", qty: 30, expiry: "yesterday", mark: "CRITICAL" },
      { item: "Tomatoes", qty: 90, expiry: "in 2 days", mark: "MINOR" },
      { item: "Fresh Milk", qty: 70, expiry: "in 3 days", mark: "MINOR" },
      { item: "Butter", qty: 60, expiry: "in 4 days", mark: "NONE" },
    ],
  },

  {
    perm: "users.manage", path: "/users", label: "Users & Access", icon: Users, group: "Administration",
    subtitle: "Approve registrations and manage roles", action: null,
    columns: [
      { key: "name", label: "Name" }, { key: "email", label: "Email" }, { key: "role", label: "Role" },
      { key: "status", label: "Status", type: "badge" },
    ],
    rows: [
      { name: "Tahmid Jubair", email: "tahmid@coldroute.com", role: "Warehouse Manager", status: "APPROVED" },
      { name: "Shahriar Hossain", email: "shahriar@coldroute.com", role: "Store Manager", status: "APPROVED" },
      { name: "Farhan Chowdhury", email: "farhan@coldroute.com", role: "Store Manager", status: "PENDING" },
      { name: "Tariq Ahmed", email: "tariq@coldroute.com", role: "Administrator", status: "PENDING" },
    ],
  },
];

export const GROUP_ORDER = ["Overview", "Warehouse", "Store", "Reports", "Administration"];
