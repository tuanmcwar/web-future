import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { dataDir } from "../src/database/owner.js";
import {
  initIdentity,
  replacePassword,
} from "../src/modules/account/passwords.js";

const path = join(dataDir(), "depth.sqlite");
import {
  databaseType,
  tursoClient,
  cloudStore,
} from "../src/database/turso.js";
let db, rl, cloud;
try {
  if (databaseType() === "sqlite" && !existsSync(path))
    throw Error(
      "Không tìm thấy " +
        path +
        ". Kiểm tra DATA_DIR hoặc khởi động Future lần đầu.",
    );
  if (!process.stdin.isTTY)
    throw Error("Hãy chạy lệnh trong cửa sổ terminal tương tác.");
  if (databaseType() === "turso")
    cloud = await cloudStore(tursoClient(), { existingOnly: true });
  db = cloud?.db ?? new DatabaseSync(path);
  initIdentity(db);
  const u = db
    .prepare("SELECT username,hash FROM users WHERE user_id=1 AND role='admin'")
    .get();
  if (!u) throw Error("Không tìm thấy Admin");
  console.log("Future · " + (cloud ? "Turso" : path) + " · " + u.username);
  rl = createInterface({
    input: process.stdin,
    output: new Writable({
      write(c, e, done) {
        done();
      },
    }),
    terminal: true,
  });
  rl.on("SIGINT", () => {
    rl.close();
    process.exit(1);
  });
  process.stdout.write("Mật khẩu mới (12–128 ký tự, nhập ẩn) ");
  const p = await rl.question("");
  process.stdout.write("\nNhập lại mật khẩu ");
  if (p !== (await rl.question(""))) throw Error("Hai mật khẩu khác nhau.");
  await replacePassword(db, 1, p, u.hash);
  await cloud?.flush();
  console.log(
    "\nĐã đổi mật khẩu, bật đăng nhập localhost và thu hồi mọi phiên.",
  );
} catch (e) {
  console.error("\n" + e.message);
  process.exitCode = 1;
} finally {
  rl?.close();
  if (cloud) cloud.close();
  else db?.close();
}
