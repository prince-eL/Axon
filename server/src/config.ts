function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

const isProduction = process.env.NODE_ENV === 'production';

export const config = {
  port: Number(process.env.PORT ?? 4000),
  isProduction,
  allowedOrigins: requireEnv('ALLOWED_ORIGINS')
    .split(',')
    .map((origin) => origin.trim()),
  centralPasskey: requireEnv('CENTRAL_PASSKEY'),
};
