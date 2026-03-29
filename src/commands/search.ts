import type { ChatInputCommandInteraction } from 'discord.js';
import { paperclip } from '../index.js';
import { buildIssueListEmbed } from '../embeds/issue.js';
import { paginate, buildPaginationRow } from '../utils/pagination.js';
import type { IssueStatus } from '../api/paperclip.js';

export async function handleSearchCommand(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();

  switch (sub) {
    case 'issues': return handleIssues(interaction);
    case 'agent':  return handleAgent(interaction);
    case 'status': return handleStatus(interaction);
    default:
      await interaction.reply({ content: 'Unknown subcommand.', ephemeral: true });
  }
}

// ── /search issues <query> ────────────────────────────────────────────────────

async function handleIssues(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const query = interaction.options.getString('query', true).toLowerCase();
  const [allIssues, agents] = await Promise.all([
    paperclip.getIssues(),
    paperclip.getAgents(),
  ]);

  const matches = allIssues.filter((i) =>
    i.title.toLowerCase().includes(query) ||
    i.identifier.toLowerCase().includes(query) ||
    (i.description ?? '').toLowerCase().includes(query)
  );

  const { items, page, totalPages } = paginate(matches, 1);
  const context = JSON.stringify({ query });
  const embed = buildIssueListEmbed(items, page, totalPages, agents, `"${query}"`);
  const paginationRow = buildPaginationRow('searchissues', page, totalPages, context);

  await interaction.editReply({
    embeds: [embed],
    components: paginationRow ? [paginationRow] : [],
  });
}

// ── /search agent <name> ──────────────────────────────────────────────────────

async function handleAgent(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const nameOrId = interaction.options.getString('name', true);
  const [agent, agents] = await Promise.all([
    paperclip.resolveAgent(nameOrId),
    paperclip.getAgents(),
  ]);

  const issues = await paperclip.getIssues({ assigneeAgentId: agent.id });

  const order: IssueStatus[] = ['in_progress', 'in_review', 'todo', 'blocked', 'backlog', 'done'];
  issues.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));

  const { items, page, totalPages } = paginate(issues, 1);
  const context = JSON.stringify({ agentId: agent.id });
  const embed = buildIssueListEmbed(items, page, totalPages, agents, agent.name);
  const paginationRow = buildPaginationRow('searchissues', page, totalPages, context);

  await interaction.editReply({
    embeds: [embed],
    components: paginationRow ? [paginationRow] : [],
  });
}

// ── /search status <status> ───────────────────────────────────────────────────

async function handleStatus(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const status = interaction.options.getString('status', true) as IssueStatus;
  const [issues, agents] = await Promise.all([
    paperclip.getIssues({ status }),
    paperclip.getAgents(),
  ]);

  const order: IssueStatus[] = ['in_progress', 'in_review', 'todo', 'blocked', 'backlog', 'done'];
  issues.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));

  const { items, page, totalPages } = paginate(issues, 1);
  const context = JSON.stringify({ status });
  const statusLabel = status.replace('_', ' ');
  const embed = buildIssueListEmbed(items, page, totalPages, agents, statusLabel);
  const paginationRow = buildPaginationRow('searchissues', page, totalPages, context);

  await interaction.editReply({
    embeds: [embed],
    components: paginationRow ? [paginationRow] : [],
  });
}
