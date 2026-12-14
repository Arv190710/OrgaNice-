import 'server-only';

function readServerSecret(name: string): string | null {
  const raw = process.env[name]?.trim();
  if (!raw || /your[-_]|placeholder|example/i.test(raw)) return null;
  return raw;
}

/**
 * Server-only environment secrets loaded strictly on the server.
 * Never import this module from a Client Component.
 */
export function getServerSecrets() {
  return {
    supabaseServiceRoleKey: readServerSecret('SUPABASE_SERVICE_ROLE_KEY'),
    geminiApiKey: readServerSecret('GEMINI_API_KEY'),
    paymentGatewayServerKey: readServerSecret('PAYMENT_GATEWAY_SERVER_KEY'),
    webhookSecretKey: readServerSecret('WEBHOOK_SECRET_KEY'),
  };
}
