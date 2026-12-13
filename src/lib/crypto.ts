import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

/** AES-256-GCM. Schlüssel: INTEGRATION_KEY (32 Byte, base64) – nur im .env des Servers. */
function key() {
  const k = Buffer.from(process.env.INTEGRATION_KEY ?? "", "base64");
  if (k.length !== 32) throw new Error("INTEGRATION_KEY fehlt oder ist nicht 32 Byte (openssl rand -base64 32)");
  return k;
}
export function encrypt(plain: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}
export function decrypt(box: string) {
  const [iv, tag, enc] = box.split(".").map((p) => Buffer.from(p, "base64"));
  const d = createDecipheriv("aes-256-gcm", key(), iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}
