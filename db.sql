CREATE DATABASE IF NOT EXISTS nutriplan_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE nutriplan_db;

CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) DEFAULT NULL,
    auth_provider VARCHAR(30) DEFAULT 'email',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_targets (
    target_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    age INT NOT NULL,
    gender VARCHAR(20) NOT NULL,
    height_cm DECIMAL(5,2) NOT NULL,
    weight_kg DECIMAL(5,2) NOT NULL,
    activity_level VARCHAR(40) NOT NULL,
    goal VARCHAR(30) DEFAULT 'maintain',
    diabetes_aware TINYINT(1) DEFAULT 1,
    bmi DECIMAL(5,2) NOT NULL,
    bmr_kcal DECIMAL(7,1) NOT NULL,
    target_calories_kcal DECIMAL(7,1) NOT NULL,
    carbs_g DECIMAL(6,1) NOT NULL,
    protein_g DECIMAL(6,1) NOT NULL,
    fat_g DECIMAL(6,1) NOT NULL,
    fiber_g DECIMAL(5,1) NOT NULL,
    sugar_limit_g DECIMAL(5,1) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS meal_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    meal_type VARCHAR(30) NOT NULL,
    food_name VARCHAR(150) NOT NULL,
    calories DECIMAL(6,1) NOT NULL,
    carbs_g DECIMAL(6,1) NOT NULL,
    protein_g DECIMAL(6,1) NOT NULL,
    fat_g DECIMAL(6,1) NOT NULL,
    fiber_g DECIMAL(6,1) NOT NULL,
    glycemic_index DECIMAL(5,1) NOT NULL,
    net_carbs_g DECIMAL(6,1) NOT NULL,
    glycemic_load DECIMAL(6,1) NOT NULL,
    diabetes_suitable TINYINT(1) NOT NULL,
    suitability_confidence_pct DECIMAL(5,1) NOT NULL,
    reduce_advice TEXT,
    add_advice TEXT,
    logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
);