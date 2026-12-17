-- ColdRoute - Cold-Chain Perishable Logistics Management System
-- CSE370 | Section 08 | Team 12 | MariaDB 10.4+ | XAMPP | phpMyAdmin
-- WARNING: Drops and recreates the coldroute database.
-- Sample login password for all users: abcd1234 (stored using bcrypt).
-- Warehouse Manager holds users.manage (approves users, assigns roles).

DROP DATABASE IF EXISTS coldroute;
CREATE DATABASE coldroute CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE coldroute;

CREATE TABLE Role (
    role_id INT AUTO_INCREMENT PRIMARY KEY,
    role_name VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE `User` (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(150) NOT NULL UNIQUE,
    First_name VARCHAR(100) NOT NULL,
    Middle_name VARCHAR(100) DEFAULT NULL,
    Last_name VARCHAR(100) NOT NULL,
    `password` VARCHAR(255) NOT NULL,
    role_name VARCHAR(100) NOT NULL,
    status ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
    approved_by INT DEFAULT NULL,
    approved_at DATETIME DEFAULT NULL,
    FOREIGN KEY (role_name) REFERENCES Role(role_name) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (approved_by) REFERENCES `User`(user_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE Permission (
    permission_id INT AUTO_INCREMENT PRIMARY KEY,
    `type` VARCHAR(100) NOT NULL UNIQUE,
    `role` VARCHAR(100) NOT NULL,
    label VARCHAR(255) NOT NULL,
    approved_by INT DEFAULT NULL,
    FOREIGN KEY (approved_by) REFERENCES `User`(user_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE Role_Permission (
    role_id INT NOT NULL,
    permission_id INT NOT NULL,
    PRIMARY KEY (role_id, permission_id),
    FOREIGN KEY (role_id) REFERENCES Role(role_id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES Permission(permission_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE Supplier (
    supplier_id INT AUTO_INCREMENT PRIMARY KEY,
    company_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE Cold_Storage (
    storage_id INT AUTO_INCREMENT PRIMARY KEY,
    max_capacity INT NOT NULL,
    set_temp DECIMAL(5,2) NOT NULL,
    zone_name VARCHAR(100) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE Truck (
    truck_id INT AUTO_INCREMENT PRIMARY KEY,
    license_plate VARCHAR(50) NOT NULL UNIQUE,
    capacity_boxes INT NOT NULL
) ENGINE=InnoDB;

CREATE TABLE Driver (
    driver_id INT AUTO_INCREMENT PRIMARY KEY,
    driver_name VARCHAR(120) NOT NULL,
    driver_phone VARCHAR(20) NOT NULL,
    truck_id INT NOT NULL,
    FOREIGN KEY (truck_id) REFERENCES Truck(truck_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE Retail_Store (
    store_id INT AUTO_INCREMENT PRIMARY KEY,
    city VARCHAR(100) NOT NULL,
    store_name VARCHAR(150) NOT NULL,
    SM_user_id INT NOT NULL,
    FOREIGN KEY (SM_user_id) REFERENCES `User`(user_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE Shipment (
    shipment_id INT AUTO_INCREMENT PRIMARY KEY,
    shipment_status ENUM('PLANNED','IN_TRANSIT','DELIVERED','CANCELLED') NOT NULL,
    expected_arrival_time DATETIME NOT NULL,
    actual_arrival_time DATETIME DEFAULT NULL,
    WM_user_id INT NOT NULL,
    truck_id INT NOT NULL,
    store_id INT NOT NULL,
    FOREIGN KEY (WM_user_id) REFERENCES `User`(user_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (truck_id) REFERENCES Truck(truck_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (store_id) REFERENCES Retail_Store(store_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE Temperature (
    temperature_id INT AUTO_INCREMENT PRIMARY KEY,
    `date` DATETIME NOT NULL,
    recorded_temp DECIMAL(6,2) NOT NULL,
    checkpoint_location VARCHAR(150) NOT NULL,
    WM_user_id INT NOT NULL,
    shipment_id INT NOT NULL,
    FOREIGN KEY (WM_user_id) REFERENCES `User`(user_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (shipment_id) REFERENCES Shipment(shipment_id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE Cargo_Batch (
    batch_id INT AUTO_INCREMENT PRIMARY KEY,
    boxes_rejected INT NOT NULL DEFAULT 0,
    expiry_date DATE NOT NULL,
    max_temp DECIMAL(6,2) NOT NULL,
    min_temp DECIMAL(6,2) NOT NULL,
    unit_cost DECIMAL(10,2) NOT NULL,
    quantity INT NOT NULL,
    item_name VARCHAR(150) NOT NULL,
    spoilage_reason VARCHAR(255) DEFAULT NULL,
    supplier_id INT NOT NULL,
    storage_id INT NOT NULL,
    shipment_id INT DEFAULT NULL,
    WM_user_id INT NOT NULL,
    FOREIGN KEY (supplier_id) REFERENCES Supplier(supplier_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (storage_id) REFERENCES Cold_Storage(storage_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (shipment_id) REFERENCES Shipment(shipment_id) ON UPDATE CASCADE ON DELETE SET NULL,
    FOREIGN KEY (WM_user_id) REFERENCES `User`(user_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CHECK (boxes_rejected >= 0),
    CHECK (quantity >= 0),
    CHECK (min_temp <= max_temp)
) ENGINE=InnoDB;

CREATE TABLE Store_Order (
    order_id INT AUTO_INCREMENT PRIMARY KEY,
    order_date DATETIME NOT NULL,
    order_status ENUM('PENDING','FULFILLED','CANCELLED') NOT NULL,
    store_id INT NOT NULL,
    SM_user_id INT NOT NULL,
    FOREIGN KEY (store_id) REFERENCES Retail_Store(store_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (SM_user_id) REFERENCES `User`(user_id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE `Order` (
    order_id INT NOT NULL,
    item_name VARCHAR(150) NOT NULL,
    quantity_boxes INT NOT NULL,
    PRIMARY KEY (order_id, item_name),
    FOREIGN KEY (order_id) REFERENCES Store_Order(order_id) ON UPDATE CASCADE ON DELETE CASCADE,
    CHECK (quantity_boxes > 0)
) ENGINE=InnoDB;

CREATE TABLE Supplier_Restock (
    restock_id INT AUTO_INCREMENT PRIMARY KEY,
    supplier_id INT NOT NULL,
    storage_id INT NOT NULL,
    item_name VARCHAR(150) NOT NULL,
    boxes_ordered INT NOT NULL,
    unit_cost DECIMAL(10,2) NOT NULL,
    `date` DATETIME NOT NULL,
    restock_status ENUM('PENDING','RECEIVED','CANCELLED') NOT NULL,
    WM_user_id INT NOT NULL,
    FOREIGN KEY (supplier_id) REFERENCES Supplier(supplier_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (storage_id) REFERENCES Cold_Storage(storage_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (WM_user_id) REFERENCES `User`(user_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CHECK (boxes_ordered > 0)
) ENGINE=InnoDB;

INSERT INTO Role VALUES (1,'Warehouse Manager'),(2,'Store Manager'),(3,'Finance Auditor'),(4,'Administrator');

SET @pw = '$2b$12$NmyBHgdAMem4tq5FZQonSuuLZYR4uPRxiO8rZyVgx.axCShWumbgu';
INSERT INTO `User` (user_id,email,First_name,Middle_name,Last_name,`password`,role_name,status,approved_by,approved_at) VALUES
(1,'tahmid@coldroute.com','Tahmid',NULL,'Jubair',@pw,'Warehouse Manager','APPROVED',NULL,NOW()),
(2,'shahriar@coldroute.com','Shahriar',NULL,'Hossain',@pw,'Store Manager','APPROVED',1,NOW()),
(3,'jamil@coldroute.com','Jamil','Hasan Khan','Ruhin',@pw,'Finance Auditor','APPROVED',1,NOW()),
(4,'abubakar@coldroute.com','Abu',NULL,'Bakar',@pw,'Store Manager','APPROVED',1,NOW()),
(5,'nadia@coldroute.com','Nadia',NULL,'Karim',@pw,'Warehouse Manager','APPROVED',1,NOW()),
(6,'farhan@coldroute.com','Farhan',NULL,'Chowdhury',@pw,'Store Manager','PENDING',NULL,NULL),
(7,'tariq@coldroute.com','Tariq',NULL,'Ahmed',@pw,'Administrator','PENDING',NULL,NULL);

INSERT INTO Permission (permission_id,`type`,`role`,label,approved_by) VALUES
(1,'dashboard.view','General','View the dashboard',1),
(2,'batches.manage','Warehouse','Batches: log intake, assign cold storage',1),
(3,'shipments.manage','Warehouse','Shipments: build (FEFO) and dispatch',1),
(4,'temperature.record','Warehouse','Temperature: record transit readings',1),
(5,'storage.manage','Warehouse','Cold-storage zones',5),
(6,'suppliers.manage','Warehouse','Suppliers',5),
(7,'fleet.manage','Warehouse','Trucks and drivers',5),
(8,'stores.manage','Warehouse','Retail stores',1),
(9,'orders.view_all','Warehouse','View all store orders',1),
(10,'restock.manage','Warehouse','Supplier restocking',5),
(11,'deliveries.inspect','Store','Inspect deliveries and record rejected boxes',1),
(12,'orders.place','Store','Place and cancel own store orders',1),
(13,'reports.loss','Reports','Report: spoilage loss and liability',5),
(14,'reports.scorecard','Reports','Report: supplier and truck scorecard',5),
(15,'reports.expiring','Reports','Report: expiring stock and markdown',1),
(16,'users.manage','Administration','Approve users, manage roles and access',1);

INSERT INTO Role_Permission (role_id,permission_id) VALUES
(1,1),(1,2),(1,3),(1,4),(1,5),(1,6),(1,7),(1,8),(1,9),(1,10),(1,16),
(2,1),(2,11),(2,12),(3,1),(3,13),(3,14),(3,15),
(4,1),(4,9),(4,13),(4,14),(4,15);

INSERT INTO Supplier VALUES
(1,'Brac Fisheries','brac.fisheries@brac.net'),(2,'Kazi Farms','info@kazifarms.com'),
(3,'Square Group','supply@squaregroup.com'),(4,'Aarong Dairy','supply@aarongdairy.com'),
(5,'PRAN Dairy Ltd.','pranexp@prangroup.com'),(6,'Akij Food & Beverage Ltd.','info@akijfood.com'),
(7,'Arla Foods Bangladesh Ltd.','supply@arlafoods.com'),(8,'Meghna Group of Industries','info@mgi.org'),
(9,'Igloo Dairy Ltd.','delifrost.igloo@amlbd.com'),(10,'Abul Khair Group','supply@abulkhair.com'),
(11,'ARK Sea Foods Ltd.','info@arkseafoods.com'),(12,'Majestic Enterprise (Pvt.) Ltd.','majestic734@yahoo.com'),
(13,'Meenhar Fisheries Ltd.','export@meenharbd.com'),(14,'Fresh Foods Ltd.','export@freshgroup-bd.com'),
(15,'Bengal Meat Processing Industries Ltd.','info@bengalmeat.com'),(16,'IBCO Food Industries Limited','export@seamarkbd.com');

INSERT INTO Cold_Storage VALUES
(1,800,4,'Dairy Zone'),(2,550,-18,'Frozen Zone'),(3,600,-20,'Meat Zone'),
(4,700,6,'Fresh Produce Zone'),(5,350,-25,'Icecream Zone'),(6,300,5,'Pharma Zone');

INSERT INTO Truck VALUES
(1,'DHAKA-METRO-11-1001',300),(2,'DHAKA-METRO-11-2002',250),
(3,'DHAKA-METRO-11-3003',350),(4,'DHAKA-METRO-11-4004',550);

INSERT INTO Driver VALUES
(1,'Ripon Mia','01711000001',1),(2,'Zamil Mia','01711000002',2),
(3,'Aman Mia','01711000003',3),(4,'Abdul Chacha','01711000004',4);

INSERT INTO Retail_Store VALUES
(1,'Dhaka','FreshMart Dhanmondi',2),(2,'Dhaka','FreshMart Gulshan',2),(3,'Chattogram','FreshMart Agrabad',2),
(4,'Dhaka','Shwapno Dhanmondi',4),(5,'Dhaka','Shwapno Uttara',4);

INSERT INTO Shipment VALUES
(1,'DELIVERED',NOW()-INTERVAL 10 DAY,NOW()-INTERVAL 10 DAY+INTERVAL 3 HOUR,1,1,1),
(2,'IN_TRANSIT',NOW()+INTERVAL 6 HOUR,NULL,1,2,2),
(3,'PLANNED',NOW()+INTERVAL 2 DAY,NULL,5,3,3),
(4,'DELIVERED',NOW()-INTERVAL 4 DAY,NOW()-INTERVAL 4 DAY-INTERVAL 1 HOUR,1,1,2);

INSERT INTO Cargo_Batch VALUES
(1,30,CURDATE()+INTERVAL 3 DAY,6,2,20,100,'Fresh Milk','Temperature spike during transit',1,1,1,1),
(2,0,CURDATE()+INTERVAL 6 DAY,7,2,15,60,'Yogurt',NULL,1,1,1,1),
(3,0,CURDATE()+INTERVAL 60 DAY,-15,-22,45,80,'Frozen Prawns',NULL,2,2,2,1),
(4,0,CURDATE()+INTERVAL 45 DAY,-16,-22,35,50,'Frozen Fish',NULL,2,2,2,1),
(5,12,CURDATE()+INTERVAL 2 DAY,10,4,10,70,'Lettuce','Wilted leaves on arrival',4,4,4,5),
(6,0,CURDATE()+INTERVAL 30 DAY,6,1,30,120,'Cheese Blocks',NULL,1,1,NULL,1),
(7,0,CURDATE()+INTERVAL 90 DAY,8,2,120,40,'Insulin Vials',NULL,3,6,NULL,5),
(8,0,CURDATE()+INTERVAL 2 DAY,12,6,8,90,'Tomatoes',NULL,4,4,NULL,5),
(9,0,CURDATE()+INTERVAL 4 DAY,6,2,25,60,'Butter',NULL,1,1,NULL,1),
(10,0,CURDATE()+INTERVAL 120 DAY,-15,-24,18,100,'Ice Cream',NULL,2,2,NULL,1),
(11,0,CURDATE()-INTERVAL 1 DAY,10,4,9,30,'Spinach',NULL,4,4,NULL,5);

INSERT INTO Temperature VALUES
(1,NOW()-INTERVAL 10 DAY-INTERVAL 3 HOUR,4,'Warehouse Gate',1,1),
(2,NOW()-INTERVAL 10 DAY-INTERVAL 2 HOUR,9.5,'Tongi Checkpoint',1,1),
(3,NOW()-INTERVAL 10 DAY-INTERVAL 1 HOUR,5,'Mohakhali Checkpoint',1,1),
(4,NOW()-INTERVAL 2 HOUR,-18,'Warehouse Gate',1,2),
(5,NOW()-INTERVAL 1 HOUR,-14,'Savar Checkpoint',1,2),
(6,NOW()-INTERVAL 4 DAY-INTERVAL 3 HOUR,6,'Warehouse Gate',1,4),
(7,NOW()-INTERVAL 4 DAY-INTERVAL 2 HOUR,7.5,'Gulshan Checkpoint',1,4);

INSERT INTO Store_Order VALUES
(1,NOW()-INTERVAL 12 DAY,'FULFILLED',1,2),(2,NOW()-INTERVAL 1 DAY,'PENDING',2,2),
(3,NOW()-INTERVAL 2 DAY,'PENDING',3,2),(4,NOW()-INTERVAL 5 DAY,'CANCELLED',3,2);

INSERT INTO `Order` VALUES
(1,'Fresh Milk',100),(1,'Yogurt',60),(2,'Cheese Blocks',40),(2,'Butter',20),(3,'Insulin',10),(4,'Ice Cream',30);

INSERT INTO Supplier_Restock VALUES
(1,4,4,'Spinach',80,9,NOW()-INTERVAL 1 DAY,'PENDING',1),
(2,1,1,'Fresh Milk',150,20,NOW()-INTERVAL 6 DAY,'RECEIVED',5),
(3,2,2,'Frozen Fish',60,35,NOW()-INTERVAL 3 DAY,'CANCELLED',1),
(4,1,3,'Beef Cuts',50,200,NOW()-INTERVAL 1 DAY,'PENDING',1);

CREATE VIEW Temperature_With_Alert AS
SELECT t.temperature_id, t.shipment_id, t.`date`, t.recorded_temp, t.checkpoint_location,
    CASE
        WHEN MAX(GREATEST(0, cb.min_temp - t.recorded_temp, t.recorded_temp - cb.max_temp)) > 2 THEN 'CRITICAL'
        WHEN MAX(GREATEST(0, cb.min_temp - t.recorded_temp, t.recorded_temp - cb.max_temp)) > 0 THEN 'MINOR'
        ELSE 'NONE'
    END AS alert_level
FROM Temperature t
LEFT JOIN Cargo_Batch cb ON cb.shipment_id = t.shipment_id
GROUP BY t.temperature_id, t.shipment_id, t.`date`, t.recorded_temp, t.checkpoint_location;