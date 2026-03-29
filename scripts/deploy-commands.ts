import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { commands } from '../src/commands/definitions.js';

const token = process.env['DISCORD_TOKEN']!;
const clientId = process.env['DISCORD_CLIENT_ID']!;
const guildId = process.env['DISCORD_GUILD_ID']!;

if (!token || !clientId || !guildId) {
  console.error('Missing DISCORD_TOKEN, DISCORD_CLIENT_ID, or DISCORD_GUILD_ID');
  process.exit(1);
}

const rest = new REST().setToken(token);
const body = commands.map((c) => c.toJSON());

(async () => {
  try {
    console.log(`Registering ${body.length} slash commands to guild ${guildId}…`);
    const data = await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body });
    console.log(`✓ Registered ${(data as unknown[]).length} commands`);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
