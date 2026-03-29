import 'dotenv/config';
import {
  Client,
  GatewayIntentBits,
  Events,
  ChatInputCommandInteraction,
  AutocompleteInteraction,
  ModalSubmitInteraction,
  ButtonInteraction,
  Interaction,
} from 'discord.js';
import { config } from './utils/config.js';
import { PaperclipClient } from './api/paperclip.js';
import { cache, fuzzyFilter } from './utils/cache.js';

// ── Paperclip client (singleton) ─────────────────────────────────────────────
export const paperclip = new PaperclipClient(
  config.paperclip.apiUrl,
  config.paperclip.apiKey,
  config.paperclip.companyId
);

// ── Discord client ────────────────────────────────────────────────────────────
const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.once(Events.ClientReady, async (c) => {
  console.log(`✓ Logged in as ${c.user.tag}`);
  console.log(`  Paperclip: ${config.paperclip.apiUrl}`);
  console.log(`  Company:   ${config.paperclip.companyId}`);

  const { startPoller } = await import('./poller.js');
  await startPoller(c);
});

// ── Autocomplete ──────────────────────────────────────────────────────────────
client.on(Events.InteractionCreate, async (interaction: Interaction) => {
  if (!interaction.isAutocomplete()) return;
  await handleAutocomplete(interaction);
});

async function handleAutocomplete(interaction: AutocompleteInteraction) {
  const focused = interaction.options.getFocused(true);
  const query = focused.value.toLowerCase();

  try {
    if (focused.name === 'name' || focused.name === 'agent') {
      let agents = cache.getAgents();
      if (!agents) {
        agents = await paperclip.getAgents();
        cache.setAgents(agents);
      }
      const filtered = fuzzyFilter(agents, query).slice(0, 25);
      await interaction.respond(
        filtered.map((a) => ({ name: a.name, value: a.id }))
      );
    } else if (focused.name === 'project') {
      let projects = cache.getProjects();
      if (!projects) {
        projects = await paperclip.getProjects();
        cache.setProjects(projects);
      }
      const filtered = fuzzyFilter(projects, query).slice(0, 25);
      await interaction.respond(
        filtered.map((p) => ({ name: p.name, value: p.id }))
      );
    } else if (focused.name === 'id') {
      // Issue autocomplete — search by identifier/title
      const issues = await paperclip.getIssues();
      const filtered = issues
        .filter((i) => {
          const q = query.toLowerCase();
          return (
            i.identifier.toLowerCase().includes(q) ||
            i.title.toLowerCase().includes(q)
          );
        })
        .slice(0, 25);
      await interaction.respond(
        filtered.map((i) => ({
          name: `${i.identifier} — ${i.title}`.slice(0, 100),
          value: i.id,
        }))
      );
    } else {
      await interaction.respond([]);
    }
  } catch {
    await interaction.respond([]);
  }
}

// ── Slash commands ────────────────────────────────────────────────────────────
client.on(Events.InteractionCreate, async (interaction: Interaction) => {
  if (!interaction.isChatInputCommand()) return;
  await handleCommand(interaction);
});

async function handleCommand(interaction: ChatInputCommandInteraction) {
  const { commandName } = interaction;

  try {
    switch (commandName) {
      case 'issue': {
        const { handleIssueCommand } = await import('./commands/issue.js');
        await handleIssueCommand(interaction);
        break;
      }
      case 'agents': {
        const { handleAgentsCommand } = await import('./commands/agents.js');
        await handleAgentsCommand(interaction);
        break;
      }
      case 'approve': {
        const { handleApproveCommand } = await import('./commands/approve.js');
        await handleApproveCommand(interaction);
        break;
      }
      case 'search': {
        const { handleSearchCommand } = await import('./commands/search.js');
        await handleSearchCommand(interaction);
        break;
      }
      default:
        await interaction.reply({ content: 'Unknown command.', ephemeral: true });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const payload = { content: `❌ Error: ${msg}`, ephemeral: true };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(payload);
    } else {
      await interaction.reply(payload);
    }
  }
}

// ── Modal submissions ─────────────────────────────────────────────────────────
client.on(Events.InteractionCreate, async (interaction: Interaction) => {
  if (!interaction.isModalSubmit()) return;
  await handleModal(interaction);
});

async function handleModal(interaction: ModalSubmitInteraction) {
  try {
    const { handleModalSubmit } = await import('./handlers/modals.js');
    await handleModalSubmit(interaction);
  } catch (err) {
    console.error('[modal error]', interaction.customId, err);
    const msg = err instanceof Error ? err.message : String(err);
    const payload = { content: `❌ Error: ${msg}`, ephemeral: true };
    try {
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(payload);
      } else {
        await interaction.reply(payload);
      }
    } catch (replyErr) {
      console.error('[modal reply error]', replyErr);
    }
  }
}

// ── Button interactions ───────────────────────────────────────────────────────
client.on(Events.InteractionCreate, async (interaction: Interaction) => {
  if (!interaction.isButton()) return;
  await handleButton(interaction);
});

async function handleButton(interaction: ButtonInteraction) {
  try {
    const { handleButtonInteraction } = await import('./handlers/buttons.js');
    await handleButtonInteraction(interaction);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const payload = { content: `❌ Error: ${msg}`, ephemeral: true };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(payload);
    } else {
      await interaction.reply(payload);
    }
  }
}

// ── Boot ──────────────────────────────────────────────────────────────────────
client.login(config.discord.token);
