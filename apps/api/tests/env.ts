import { resolve } from "path";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "unit-test-only-secret-not-for-production";
process.env.TELEBIRR_VERIFY_URL = "https://transactioninfo.ethiotelecom.et/receipt";
process.env.TELEBIRR_RECEIVER_NAME = "Raffle System";
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  "postgresql://postgres:postgres@localhost:5432/raffle_test";
process.env.UPLOAD_DIR = resolve(__dirname, "..", ".test-uploads");
