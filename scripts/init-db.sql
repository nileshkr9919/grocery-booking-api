-- Creates all service databases on first Postgres startup.
-- This file is mounted to /docker-entrypoint-initdb.d/ and runs once.

CREATE DATABASE auth_db;
CREATE DATABASE user_db;
CREATE DATABASE admin_db;
CREATE DATABASE order_db;
CREATE DATABASE inventory_db;
