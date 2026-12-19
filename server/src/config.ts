function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

const isProduction = process.env.NODE_ENV === 'production';

/**
 * Origins allowed to make state-changing requests. On Render the app's own public URL is
 * provided as RENDER_EXTERNAL_URL, so ALLOWED_ORIGINS only needs setting for extra domains.
 */
function readAllowedOrigins(): string[] {
  const configured = process.env.ALLOWED_ORIGINS ?? process.env.RENDER_EXTERNAL_URL;
  if (!configured) throw new Error('Missing required environment variable ALLOWED_ORIGINS');
  return configured.split(',').map((origin) => origin.trim());
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  isProduction,
  allowedOrigins: readAllowedOrigins(),
  centralPasskey: requireEnv('CENTRAL_PASSKEY'),
};
