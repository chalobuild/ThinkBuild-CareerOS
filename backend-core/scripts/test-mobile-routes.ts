import { config } from "../app/config/config";

const BASE_URL = process.env.TEST_BASE_URL ?? `http://localhost:${config.PORT}`;
const EMAIL = process.env.SEED_EMAIL ?? "atharvabholework@gmail.com";
const PASSWORD = process.env.SEED_PASSWORD ?? "CareerOS@2026";

async function checkRoute(
  method: string,
  path: string,
  token?: string,
  body?: unknown
) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (res.status === 404) {
    throw new Error(`404 Not Found on ${method} ${path}: ${text}`);
  }
  console.info(`${method} ${path} -> ${res.status}`);
  return { status: res.status, text };
}

async function main() {
  console.info(`Testing routes against ${BASE_URL}...`);

  // 1. Password Login
  const loginRes = await checkRoute("POST", "/auth/login", undefined, {
    email: EMAIL,
    password: PASSWORD,
  });
  if (loginRes.status !== 200) {
    throw new Error(`Login failed (${loginRes.status}): ${loginRes.text}`);
  }
  const { accessToken } = JSON.parse(loginRes.text) as { accessToken: string };
  if (!accessToken) throw new Error("Missing accessToken from /auth/login");

  // 2. SSO Discover & Mobile Exchange (400 expected on empty handoffCode, NOT 404)
  await checkRoute("GET", `/auth/sso/discover?email=${encodeURIComponent(EMAIL)}`);
  await checkRoute("POST", "/auth/sso/mobile/exchange", undefined, {});

  // 3. Mobile Authenticated Routes (verify none return 404)
  await checkRoute("GET", "/auth/me", accessToken);
  await checkRoute("GET", "/mobile/home", accessToken);
  await checkRoute("GET", "/mobile/readiness", accessToken);
  await checkRoute("GET", "/mobile/connect/mentors", accessToken);
  await checkRoute("GET", "/mobile/connect/threads", accessToken);
  await checkRoute("GET", "/mobile/alumni/connect", accessToken);
  await checkRoute("GET", "/mobile/tpo/flagged-connections", accessToken);
  await checkRoute("GET", "/mobile/applications", accessToken);
  await checkRoute("GET", "/mobile/rewards", accessToken);
  await checkRoute("GET", "/mobile/profile", accessToken);
  await checkRoute("GET", "/mobile/skills-matrix", accessToken);
  await checkRoute("GET", "/mobile/academics", accessToken);
  await checkRoute("GET", "/mobile/jobs", accessToken);

  console.info("All mobile & SSO routes verified (0 x 404s)!");
}

main().catch((err) => {
  console.error("Route check failed:", err);
  process.exit(1);
});
