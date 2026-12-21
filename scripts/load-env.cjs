const dotenv = require("dotenv");

dotenv.config({ path: process.env.DOTENV_CONFIG_PATH || ".env.local" });
