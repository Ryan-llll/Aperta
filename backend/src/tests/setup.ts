// Runs before every test file: point Prisma at the test database (never the real one).
import "dotenv/config";

process.env.NODE_ENV = "test";
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
else process.env.DATABASE_URL = "postgresql://no-test-database";
