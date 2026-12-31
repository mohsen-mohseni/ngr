-- Extra database used when running the backend test-suite against MySQL (TEST_DATABASE_URL).
CREATE DATABASE IF NOT EXISTS app_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON app_test.* TO 'app'@'%';
