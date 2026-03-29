import {
  ChatInputCommandInteraction,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  ComponentType,
} from 'discord.js';
import { paperclip } from '../index.js';
import { buildIssueEmbed, buildIssueActionRow, buildIssueListEmbed } from '../embeds/issue.js';
import { paginate, buildPaginationRow } from '../utils/pagination.js';
import type { IssuePriority, IssueStatus } from '../api/paperclip.js';

export async function handleIssueCommand(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();

  switch (sub) {
    case 'new':    return handleNew(interaction);
    case 'view':   return handleView(interaction);
    case 'list':   return handleList(interaction);
    case 'comment':return handleComment(interaction);
    case 'close':  return handleClose(interaction);
    default:
      await interaction.reply({ content: 'Unknown subcommand.', ephemeral: true });
  }
}

// ── /issue new ────────────────────────────────────────────────────────────────

async function handleNew(interaction: ChatInputCommandInteraction) {
  const modal = new ModalBuilder()
    .setCustomId('issue:new')
    .setTitle('Create New Issue');

  const titleInput = new TextInputBuilder()
    .setCustomId('title')
    .setLabel('Title')
    .setStyle(TextInputStyle.Short)
    .setMaxLength(100)
    .setRequired(true)
    .setPlaceholder('e.g. Write Hathora migration guide');

  const descInput = new TextInputBuilder()
    .setCustomId('description')
    .setLabel('Description (optional)')
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(1000)
    .setRequired(false)
    .setPlaceholder('What needs to be done and why?');

  const priorityInput = new TextInputBuilder()
    .setCustomId('priority')
    .setLabel('Priority (low / medium / high / critical)')
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setValue('medium')
    .setPlaceholder('medium');

  const assigneeInput = new TextInputBuilder()
    .setCustomId('assignee')
    .setLabel('Assign to agent (optional, name prefix)')
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setPlaceholder('e.g. Athena');

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(titleInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(descInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(priorityInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(assigneeInput)
  );

  await interaction.showModal(modal);
}

// ── /issue view ───────────────────────────────────────────────────────────────

async function handleView(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const id = interaction.options.getString('id', true);
  const issue = await paperclip.resolveIssue(id);

  const [agents, projects] = await Promise.all([
    paperclip.getAgents(),
    paperclip.getProjects(),
  ]);

  const agent = issue.assigneeAgentId
    ? (agents.find((a) => a.id === issue.assigneeAgentId) ?? null)
    : null;
  const project = issue.projectId
    ? (projects.find((p) => p.id === issue.projectId) ?? null)
    : null;

  const embed = buildIssueEmbed(issue, agent, project);
  const row = buildIssueActionRow(issue);

  await interaction.editReply({ embeds: [embed], components: [row] });
}

// ── /issue list ───────────────────────────────────────────────────────────────

async function handleList(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const status = interaction.options.getString('status') as IssueStatus | null;
  const agentId = interaction.options.getString('agent');
  const projectId = interaction.options.getString('project');

  const issues = await paperclip.getIssues({
    ...(status ? { status } : {}),
    ...(agentId ? { assigneeAgentId: agentId } : {}),
    ...(projectId ? { projectId } : {}),
  });

  const agents = await paperclip.getAgents();

  // Sort: in_progress first, then todo, then others
  const order: IssueStatus[] = ['in_progress', 'in_review', 'todo', 'blocked', 'backlog', 'done'];
  issues.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));

  const { items, page, totalPages } = paginate(issues, 1);

  // Build filter label
  const filterParts: string[] = [];
  if (status) filterParts.push(status.replace('_', ' '));
  if (agentId) {
    const a = agents.find((ag) => ag.id === agentId);
    if (a) filterParts.push(a.name);
  }

  const embed = buildIssueListEmbed(items, page, totalPages, agents, filterParts.join(' · ') || undefined);
  const paginationRow = buildPaginationRow('issuelist', page, totalPages, JSON.stringify({ status, agentId, projectId }));

  const components = paginationRow ? [paginationRow] : [];
  await interaction.editReply({ embeds: [embed], components });
}

// ── /issue comment ────────────────────────────────────────────────────────────

async function handleComment(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const id = interaction.options.getString('id', true);
  const text = interaction.options.getString('text', true);

  const issue = await paperclip.resolveIssue(id);
  await paperclip.commentOnIssue(issue.id, text);

  await interaction.editReply({
    content: `✅ Comment added to **${issue.identifier}**.`,
  });
}

// ── /issue close ──────────────────────────────────────────────────────────────

async function handleClose(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const id = interaction.options.getString('id', true);
  const resolution = interaction.options.getString('resolution') ?? undefined;

  const issue = await paperclip.resolveIssue(id);

  if (issue.status === 'done') {
    await interaction.editReply({ content: `ℹ️ **${issue.identifier}** is already closed.` });
    return;
  }

  const updated = await paperclip.patchIssue(issue.id, {
    status: 'done',
    ...(resolution ? { description: `${issue.description ?? ''}\n\n**Resolution:** ${resolution}`.trim() } : {}),
  });

  const [agents, projects] = await Promise.all([
    paperclip.getAgents(),
    paperclip.getProjects(),
  ]);

  const agent = updated.assigneeAgentId
    ? (agents.find((a) => a.id === updated.assigneeAgentId) ?? null)
    : null;
  const project = updated.projectId
    ? (projects.find((p) => p.id === updated.projectId) ?? null)
    : null;

  const embed = buildIssueEmbed(updated, agent, project);
  await interaction.editReply({
    content: `✅ **${updated.identifier}** closed.`,
    embeds: [embed],
    components: [],
  });
}
