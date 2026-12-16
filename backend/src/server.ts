import { createServer } from "./app";
import { env } from "./config/env";
export { createServer };

if (require.main === module) {
  createServer().listen(env.PORT, "0.0.0.0", () =>
    console.log(`API ready on port ${env.PORT}`)
  );
}
