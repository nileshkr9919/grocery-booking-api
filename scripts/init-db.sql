-- Creates service databases on first Postgres startup (Phase 2 redesign).
-- Databases: auth_db (auth-service), catalog_db (catalog-service), order_db (order-service)
-- This file is mounted to /docker-entrypoint-initdb.d/ and runs once.

CREATE DATABASE auth_db;
CREATE DATABASE catalog_db;
CREATE DATABASE order_db;
