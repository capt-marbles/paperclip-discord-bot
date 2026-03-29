"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const discord_js_1 = require("discord.js");
const definitions_js_1 = require("../src/commands/definitions.js");
const token = process.env['DISCORD_TOKEN'];
const clientId = process.env['DISCORD_CLIENT_ID'];
const guildId = process.env['DISCORD_GUILD_ID'];
if (!token || !clientId || !guildId) {
    console.error('Missing DISCORD_TOKEN, DISCORD_CLIENT_ID, or DISCORD_GUILD_ID');
    process.exit(1);
}
const rest = new discord_js_1.REST().setToken(token);
const body = definitions_js_1.commands.map((c) => c.toJSON());
(async () => {
    try {
        console.log(`Registering ${body.length} slash commands to guild ${guildId}…`);
        const data = await rest.put(discord_js_1.Routes.applicationGuildCommands(clientId, guildId), { body });
        console.log(`✓ Registered ${data.length} commands`);
    }
    catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
