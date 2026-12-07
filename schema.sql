CREATE DATABASE IF NOT EXISTS product_manager CHARACTER SET utf8mb4;
USE product_manager;

CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL,
    quantity INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(255) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(60) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO products (id, name, price, quantity)
VALUES (1, 'Clavier Nebula X47', 47.83, 17)
ON DUPLICATE KEY UPDATE id = products.id;

INSERT INTO users (username, email, password_hash)
VALUES ('catalogue_orion', 'orion47@example.com', '$2b$12$zpZUHl.IqypJZwYxys4g3.Mt7e2NftZg24Em9.nkbF/7Aydd5ckHa')
ON DUPLICATE KEY UPDATE id = users.id;
