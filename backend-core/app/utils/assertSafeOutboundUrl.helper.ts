import dns from "node:dns/promises";
import net from "node:net";

const BLOCKED_HOSTNAMES = new Set([
  "metadata.google.internal",
  "metadata.goog",
  "metadata",
]);

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
    return true;
  }
  const [a, b] = parts;

  // 0.0.0.0/8 (unspecified / "this host")
  if (a === 0) return true;
  // 10.0.0.0/8 (RFC1918 private)
  if (a === 10) return true;
  // 100.64.0.0/10 (carrier-grade NAT)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 127.0.0.0/8 (loopback)
  if (a === 127) return true;
  // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12 (RFC1918 private)
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.168.0.0/16 (RFC1918 private)
  if (a === 192 && b === 168) return true;
  // 224.0.0.0/4 (multicast) and 240.0.0.0/4 (reserved)
  if (a >= 224) return true;

  return false;
}

function isBlockedIp(address: string): boolean {
  const normalized = address.trim().toLowerCase();
  const version = net.isIP(normalized);

  if (version === 4) {
    return isBlockedIpv4(normalized);
  }

  if (version === 6) {
    // Unspecified or loopback
    if (normalized === "::" || normalized === "::1") return true;
    // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:169.254.169.254)
    if (normalized.startsWith("::ffff:")) {
      const v4 = normalized.slice(7);
      if (net.isIP(v4) === 4) {
        return isBlockedIpv4(v4);
      }
      return true;
    }
    // Unique local addresses (fc00::/7)
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
    // Link-local (fe80::/10)
    if (
      normalized.startsWith("fe8") ||
      normalized.startsWith("fe9") ||
      normalized.startsWith("fea") ||
      normalized.startsWith("feb")
    ) {
      return true;
    }
    // Multicast (ff00::/8)
    if (normalized.startsWith("ff")) return true;
    return false;
  }

  return true;
}

/**
 * Validates that an outbound URL is safe to fetch (prevents SSRF against
 * loopback, RFC1918 private networks, link-local / cloud metadata endpoints,
 * embedded credentials, and non-HTTPS schemes).
 */
export async function assertSafeOutboundUrl(
  rawUrl: string,
  options: { allowHttp?: boolean } = {}
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid outbound URL: '${rawUrl}'`);
  }

  const allowedProtocols = options.allowHttp ? new Set(["https:", "http:"]) : new Set(["https:"]);
  if (!allowedProtocols.has(parsed.protocol)) {
    throw new Error(`Blocked outbound URL protocol: '${parsed.protocol}'`);
  }

  if (parsed.username || parsed.password) {
    throw new Error("Outbound URLs with embedded credentials are not allowed");
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !hostname ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    BLOCKED_HOSTNAMES.has(hostname)
  ) {
    throw new Error(`Blocked outbound hostname: '${hostname}'`);
  }

  // If the hostname is a raw IP literal, check it directly.
  if (net.isIP(hostname) !== 0) {
    if (isBlockedIp(hostname)) {
      throw new Error(`Blocked outbound IP address: '${hostname}'`);
    }
    return parsed;
  }

  const records = await dns.lookup(hostname, { all: true, verbatim: true });
  if (records.length === 0) {
    throw new Error(`Could not resolve outbound hostname: '${hostname}'`);
  }

  for (const record of records) {
    if (isBlockedIp(record.address)) {
      throw new Error(
        `Outbound hostname '${hostname}' resolved to a blocked IP address`
      );
    }
  }

  return parsed;
}
