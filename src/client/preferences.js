// Preserve the original browser layout for owner 1 only.
let owner;
export function selectOwner(id) {
  owner = id;
}
const key = (k) => {
  if (!owner) throw Error("Chưa đăng nhập");
  return "future." + owner + "." + k;
};
export const preferences = {
  getItem(k) {
    const name = key(k);
    if (owner === 1 && localStorage.getItem(name) === null) {
      const value = localStorage.getItem(k);
      if (value !== null) {
        localStorage.setItem(name, value);
        localStorage.removeItem(k);
      }
    }
    return localStorage.getItem(name);
  },
  setItem(k, v) {
    localStorage.setItem(key(k), v);
  },
};
