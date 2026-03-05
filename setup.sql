-- Run this ONCE in phpMyAdmin
CREATE DATABASE IF NOT EXISTS salaryai_paper1
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE salaryai_paper1;

CREATE TABLE IF NOT EXISTS predictions (
    id               INT NOT NULL AUTO_INCREMENT,
    predicted_salary DECIMAL(12,2) NOT NULL,
    gender           TINYINT NOT NULL COMMENT '0=Female 1=Male',
    age              TINYINT NOT NULL,
    phd              TINYINT NOT NULL COMMENT '0=No 1=Yes',
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SELECT 'Done! salaryai_paper1 database is ready.' AS status;
