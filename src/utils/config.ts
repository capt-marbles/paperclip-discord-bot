import 'dotenv/config';

function require_env(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required environment variable: ${key}`);
  return val;
}

export const config = {
  discord: {
    token: require_env('DISCORD_TOKEN'),
    clientId: require_env('DISCORD_CLIENT_ID'),
    guildId: require_env('DISCORD_GUILD_ID'),
    approvalChannelId: process.env['APPROVAL_CHANNEL_ID'],
    notificationsChannelId: process.env['NOTIFICATIONS_CHANNEL_ID'] ?? process.env['APPROVAL_CHANNEL_ID'],
    botAdminRoleId: process.env['BOT_ADMIN_ROLE_ID'],
    approverRoleId: process.env['APPROVER_ROLE_ID'],
  },
  paperclip: {
    apiUrl: process.env['PAPERCLIP_API_URL'] ?? 'http://localhost:3101',
    apiKey: process.env['PAPERCLIP_API_KEY'],
    companyId: require_env('PAPERCLIP_COMPANY_ID'),
  },
  poll: {
    intervalMs: parseInt(process.env['POLL_INTERVAL_MS'] ?? '15000', 10),
  },
} as const;
