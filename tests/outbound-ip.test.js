import test from "node:test";
import assert from "node:assert/strict";
import { outboundIP } from "../src/modules/account/outbound-ip.js";

test("IP máy chủ chỉ gọi ipify, gộp các yêu cầu đồng thời và làm mới sau 5 giây", async () => {
  let n = 0,
    now = 10000;
  const read = outboundIP(
    async (url, options) => {
      assert.equal(url, "https://api.ipify.org");
      assert.equal(options.redirect, "error");
      assert.equal(options.headers, undefined);
      return new Response("192.0.2." + ++n + "\n");
    },
    () => now,
  );
  const results = await Promise.all([read(), read()]);
  assert.deepEqual(results[0], { ip: "192.0.2.1", checkedAt: 10000 });
  assert.deepEqual(results[0], results[1]);
  now += 4999;
  assert.equal((await read()).checkedAt, 10000);
  now++;
  assert.deepEqual(await read(), { ip: "192.0.2.2", checkedAt: 15000 });
});
test("Không dùng kết quả cũ khi truy vấn thất bại, có thể thử lại", async () => {
  const replies = [
    new Response("192.0.2.1"),
    new Response("192.0.2.2", { status: 503 }),
    new Response("<html>error</html>"),
    new Response("::1"),
    new Response("192.0.2.3"),
  ];
  let t = 0;
  const read = outboundIP(
    async () => replies.shift(),
    () => t,
  );
  await read();
  t += 6000;
  for (let i = 0; i < 3; i++) await assert.rejects(read());
  assert.equal((await read()).ip, "192.0.2.3");
});
