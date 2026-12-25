import { createContext, useContext } from "react";

const Account = createContext(null);
export const useAccount = () => useContext(Account);
async function post(op, fields = {}) {
  const response = await fetch("/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Dashboard": "1" },
    body: JSON.stringify({ ...fields, op }),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Không thể kết nối Future");
  return result;
}

export { Account, post };
