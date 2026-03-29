import type { ChatInputCommandInteraction } from 'discord.js';
import { paperclip } from '../index.js';
import { buildAgentEmbed, buildAgentListEmbed } from '../embeds/agent.js';
import { paginate, buildPaginationRow } from '../utils/pagination.js';
import { isAdmin } from '../utils/auth.js';

export async function handleAgentsCommand(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();

  switch (sub) {
    case 'list':   return handleList(interaction);
    case 'status': return handleStatus(interaction);
    case 'pause':  return handlePause(interaction);
    case 'resume': return handleResume(interaction);
    default:
      await interaction.reply({ content: 'Unknown subcommand.', ephemeral: true });
  }
}

// ── /agents list ──────────────────────────────────────────────────────────────

async function handleList(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const agents = await paperclip.getAgents();

  // Sort: running first, then idle, then paused, then error
  const order = ['running', 'idle', 'paused', 'error'];
  agents.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));

  const { items, page, totalPages } = paginate(agents, 1);
  const embed = buildAgentListEmbed(items, page, totalPages);
  const paginationRow = buildPaginationRow('agentlist', page, totalPages, '{}');

  await interaction.editReply({
    embeds: [embed],
    components: paginationRow ? [paginationRow] : [],
  });
}

// ── /agents status ────────────────────────────────────────────────────────────

async function handleStatus(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const nameOrId = interaction.options.getString('name', true);
  const agent = await paperclip.resolveAgent(nameOrId);
  const company = await paperclip.getCompany();

  await interaction.editReply({ embeds: [buildAgentEmbed(agent, company)] });
}

// ── /agents pause ─────────────────────────────────────────────────────────────

async function handlePause(interaction: ChatInputCommandInteraction) {
  if (!isAdmin(interaction.member as any)) {
    await interaction.reply({ content: '❌ Admin role required.', ephemeral: true });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  const nameOrId = interaction.options.getString('name', true);
  const reason = interaction.options.getString('reason') ?? undefined;

  const agent = await paperclip.resolveAgent(nameOrId);

  if (agent.status === 'paused') {
    await interaction.editReply({ content: `ℹ️ **${agent.name}** is already paused.` });
    return;
  }

  const updated = await paperclip.pauseAgent(agent.id, reason);
  await interaction.editReply({
    content: `⏸️ **${updated.name}** paused.${reason ? `\nReason: ${reason}` : ''}`,
    embeds: [buildAgentEmbed(updated)],
  });
}

// ── /agents resume ────────────────────────────────────────────────────────────

async function handleResume(interaction: ChatInputCommandInteraction) {
  if (!isAdmin(interaction.member as any)) {
    await interaction.reply({ content: '❌ Admin role required.', ephemeral: true });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  const nameOrId = interaction.options.getString('name', true);
  const agent = await paperclip.resolveAgent(nameOrId);

  if (agent.status !== 'paused') {
    await interaction.editReply({ content: `ℹ️ **${agent.name}** is not paused (status: ${agent.status}).` });
    return;
  }

  const updated = await paperclip.resumeAgent(agent.id);
  await interaction.editReply({
    content: `▶️ **${updated.name}** resumed.`,
    embeds: [buildAgentEmbed(updated)],
  });
}
