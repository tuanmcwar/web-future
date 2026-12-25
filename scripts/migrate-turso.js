import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { dataDir } from "../src/database/owner.js";
import { migrate, tursoClient } from "../src/database/turso.js";

let source, client;
try {
  source = new DatabaseSync(
    process.argv[2] || join(dataDir(), "depth.sqlite"),
    { readOnly: true },
  );
  client = tursoClient();
  const count = await migrate(source, client);
  console.log("Đã chuyển và đối chiếu", count, "dòng trên Turso.");
} catch (e) {
  console.error(
    "Không nhập được dữ liệu. Kiểm tra file 3.1.0, token và Turso trống.",
    e.code || e.message,
  );
  process.exitCode = 1;
} finally {
  source?.close();
  client?.close();
}
