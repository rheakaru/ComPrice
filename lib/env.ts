// Fail-fast env validation. Server-only — do not import from client components.
const REQUIRED_SERVER_ENV = [
  "DATA_GOV_IN_API_KEY",
  "ANTHROPIC_API_KEY",
  "GOOGLE_MAPS_API_KEY",
  "FIREBASE_ADMIN_KEY",
] as const;

const REQUIRED_PUBLIC_ENV = ["NEXT_PUBLIC_FIREBASE_CONFIG"] as const;

export function assertServerEnv(): void {
  const missing: string[] = [];
  for (const k of REQUIRED_SERVER_ENV) {
    if (!process.env[k]) missing.push(k);
  }
  for (const k of REQUIRED_PUBLIC_ENV) {
    if (!process.env[k]) missing.push(k);
  }
  if (missing.length) {
    throw new Error(
      `Missing required env vars: ${missing.join(", ")}. ` +
        `Copy .env.local.example to .env.local and fill them in.`,
    );
  }
}

export function envStatus(): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const k of [...REQUIRED_SERVER_ENV, ...REQUIRED_PUBLIC_ENV]) {
    out[k] = Boolean(process.env[k]);
  }
  return out;
}
