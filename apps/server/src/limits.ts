import { BlockList, isIP } from "node:net";
import { UserError } from "./util";

/** Fixed windows in memory. A restart clears them, which is fine here. */
export class RateLimiter {
  private hits = new Map<string, { n: number; reset: number }>();
  constructor(private now: () => number) {}
  take(group: string, ip: string, max: number, windowMs: number) {
    const now = this.now();
    if (this.hits.size > 20_000) for (const [k, v] of this.hits) if (v.reset <= now) this.hits.delete(k);
    if (this.hits.size > 50_000) this.hits.clear();
    const k = `${group}|${ip}`;
    let h = this.hits.get(k);
    if (!h || h.reset <= now) this.hits.set(k, (h = { n: 0, reset: now + windowMs }));
    if (++h.n > max) throw new UserError(429, "Too many requests. Wait a little and try again.", "rate_limited");
  }
}

const plain = (ip: string) => ip.replace(/^::ffff:(?=\d+\.)/i, "").trim();
/** One key for one IPv4 address, or for one IPv6 /64. */
function ipKey(ip: string): string {
  if (isIP(ip) !== 6) return ip;
  const [a = "", b = ""] = ip.toLowerCase().split("::");
  const left = a ? a.split(":") : [];
  const right = b ? b.split(":") : [];
  const full = ip.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return full.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":");
}
/** X-Forwarded-For counts only when the request comes from a trusted proxy. The last address that is not a proxy is the client. */
export function clientIp(trusted: string[]) {
  const list = new BlockList();
  for (const t of trusted) {
    const [ip = "", bits] = t.split("/");
    const v = isIP(ip);
    if (!v) throw new Error("TRUSTED_PROXIES holds a value that is not an IP address or a range");
    const fam = v === 6 ? "ipv6" : "ipv4";
    if (bits) list.addSubnet(ip, Number(bits), fam);
    else list.addAddress(ip, fam);
  }
  const isProxy = (ip: string) => isIP(ip) !== 0 && list.check(ip, isIP(ip) === 6 ? "ipv6" : "ipv4");
  return (peer: string, forwarded?: string | null) => {
    let ip = plain(peer);
    const hops = (forwarded ?? "").split(",").map(plain).filter(Boolean);
    while (isProxy(ip) && hops.length) {
      const next = hops.pop()!;
      if (!isIP(next)) break;
      ip = next;
    }
    return ipKey(ip);
  };
}
