import {
  ButtonInteraction,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ChannelType,
  ThreadAutoArchiveDuration,
} from 'discord.js';
import { paperclip } from '../index.js';
import { buildIssueEmbed } from '../embeds/issue.js';
import { buildIssueListEmbed } from '../embeds/issue.js';
import { decodePageId, paginate, buildPaginationRow } from '../utils/pagination.js';
import { isApprover, isAdmin } from '../utils/auth.js';
import type { IssueStatus } from '../api/paperclip.js';
import { buildAgentListEmbed } from '../embeds/agent.js';
import { buildApprovalListEmbed, buildApprovalEmbed, buildApprovalActionRow } from '../embeds/approval.js';
import type { ApprovalStatus } from '../api/paperclip.js';

export async function handleButtonInteraction(interaction: ButtonInteraction) {
  const { customId } = interaction;

  // ── Issue buttons ──────────────────────────────────────────────────────────
  if (customId.startsWith('issue:thread:')) {
    return handleOpenThread(interaction, customId.replace('issue:thread:', ''));
  }
  if (customId.startsWith('issue:close:')) {
    return handleCloseIssue(interaction, customId.replace('issue:close:', ''));
  }
  if (customId.startsWith('issue:comment:')) {
    return handleCommentModal(interaction, customId.replace('issue:comment:', ''));
  }

  // ── Pagination ─────────────────────────────────────────────────────────────
  if (customId.startsWith('issuelist:')) {
    return handleIssueListPage(interaction);
  }
  if (customId.startsWith('agentlist:')) {
    return handleAgentListPage(interaction);
  }
  if (customId.startsWith('approvelist:')) {
    return handleApproveListPage(interaction);
  }
  if (customId.startsWith('searchissues:')) {
    return handleSearchIssuesPage(interaction);
  }

  // ── Approval buttons ───────────────────────────────────────────────────────
  if (customId.startsWith('approve:yes:')) {
    return handleApprove(interaction, customId.replace('approve:yes:', ''));
  }
  if (customId.startsWith('approve:no:')) {
    return handleRejectModal(interaction, customId.replace('approve:no:', ''));
  }
  if (customId.startsWith('approve:revise:')) {
    return handleReviseModal(interaction, customId.replace('approve:revise:', ''));
  }
  if (customId.startsWith('approve:confirm-all')) {
    return handleConfirmApproveAll(interaction);
  }
  if (customId === 'approve:cancel') {
    await interaction.update({ content: '↩️ Cancelled.', components: [], embeds: [] });
    return;
  }

  await interaction.reply({ content: `Unknown button: ${customId}`, ephemeral: true });
}

// ── Issue: open thread ────────────────────────────────────────────────────────

async function handleOpenThread(interaction: ButtonInteraction, issueId: string) {
  await interaction.deferReply({ ephemeral: true });

  const issue = await paperclip.resolveIssue(issueId);
  const channel = interaction.channel;

  if (!channel || channel.type !== ChannelType.GuildText) {
    await interaction.editReply({ content: 'Threads can only be created in text channels.' });
    return;
  }

  // Check if a thread already exists for this issue
  const existing = channel.threads.cache.find(
    (t) => t.name === `${issue.identifier} — ${issue.title}`.slice(0, 100)
  );
  if (existing) {
    await interaction.editReply({ content: `Thread already exists: ${existing.url}` });
    return;
  }

  const thread = await channel.threads.create({
    name: `${issue.identifier} — ${issue.title}`.slice(0, 100),
    autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
    reason: `Paperclip issue ${issue.identifier}`,
  });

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

  await thread.send({ embeds: [buildIssueEmbed(issue, agent, project)] });
  await interaction.editReply({ content: `💬 Thread created: ${thread.url}` });
}

// ── Issue: close ──────────────────────────────────────────────────────────────

async function handleCloseIssue(interaction: ButtonInteraction, issueId: string) {
  await interaction.deferUpdate();

  const issue = await paperclip.resolveIssue(issueId);
  if (issue.status === 'done') {
    await interaction.followUp({ content: `ℹ️ **${issue.identifier}** is already closed.`, ephemeral: true });
    return;
  }

  const updated = await paperclip.patchIssue(issue.id, { status: 'done' });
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

  await interaction.editReply({
    content: `✅ **${updated.identifier}** closed.`,
    embeds: [buildIssueEmbed(updated, agent, project)],
    components: [],
  });
}

// ── Issue: comment modal ──────────────────────────────────────────────────────

async function handleCommentModal(interaction: ButtonInteraction, issueId: string) {
  const modal = new ModalBuilder()
    .setCustomId(`issue:comment:${issueId}`)
    .setTitle('Add Comment');

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(
      new TextInputBuilder()
        .setCustomId('body')
        .setLabel('Comment')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMaxLength(2000)
    )
  );

  await interaction.showModal(modal);
}

// ── Issue list: pagination ────────────────────────────────────────────────────

async function handleIssueListPage(interaction: ButtonInteraction) {
  await interaction.deferUpdate();

  const decoded = decodePageId(interaction.customId);
  if (!decoded) {
    await interaction.followUp({ content: 'Invalid pagination state.', ephemeral: true });
    return;
  }

  const { page, context } = decoded;
  const filters = JSON.parse(context) as {
    status?: IssueStatus;
    agentId?: string;
    projectId?: string;
  };

  const issues = await paperclip.getIssues({
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.agentId ? { assigneeAgentId: filters.agentId } : {}),
    ...(filters.projectId ? { projectId: filters.projectId } : {}),
  });

  const agents = await paperclip.getAgents();
  const { items, page: currentPage, totalPages } = paginate(issues, page);
  const embed = buildIssueListEmbed(items, currentPage, totalPages, agents);
  const paginationRow = buildPaginationRow('issuelist', currentPage, totalPages, context);

  await interaction.editReply({
    embeds: [embed],
    components: paginationRow ? [paginationRow] : [],
  });
}

// ── Search issues: pagination ─────────────────────────────────────────────────

async function handleSearchIssuesPage(interaction: ButtonInteraction) {
  await interaction.deferUpdate();

  const decoded = decodePageId(interaction.customId);
  if (!decoded) {
    await interaction.followUp({ content: 'Invalid pagination state.', ephemeral: true });
    return;
  }

  const { page, context } = decoded;
  const filters = JSON.parse(context) as {
    query?: string;
    agentId?: string;
    status?: IssueStatus;
  };

  const [allIssues, agents] = await Promise.all([
    paperclip.getIssues({
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.agentId ? { assigneeAgentId: filters.agentId } : {}),
    }),
    paperclip.getAgents(),
  ]);

  const matches = filters.query
    ? allIssues.filter((i) => {
        const q = filters.query!.toLowerCase();
        return (
          i.title.toLowerCase().includes(q) ||
          i.identifier.toLowerCase().includes(q) ||
          (i.description ?? '').toLowerCase().includes(q)
        );
      })
    : allIssues;

  const filterLabel = filters.query
    ? `"${filters.query}"`
    : filters.status
    ? filters.status.replace('_', ' ')
    : filters.agentId
    ? (agents.find((a) => a.id === filters.agentId)?.name ?? 'agent')
    : undefined;

  const { items, page: currentPage, totalPages } = paginate(matches, page);
  const embed = buildIssueListEmbed(items, currentPage, totalPages, agents, filterLabel);
  const paginationRow = buildPaginationRow('searchissues', currentPage, totalPages, context);

  await interaction.editReply({
    embeds: [embed],
    components: paginationRow ? [paginationRow] : [],
  });
}

// ── Agent list: pagination ────────────────────────────────────────────────────

async function handleAgentListPage(interaction: ButtonInteraction) {
  await interaction.deferUpdate();

  const decoded = decodePageId(interaction.customId);
  if (!decoded) {
    await interaction.followUp({ content: 'Invalid pagination state.', ephemeral: true });
    return;
  }

  const { page } = decoded;
  const agents = await paperclip.getAgents();
  const order = ['running', 'idle', 'paused', 'error'];
  agents.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));

  const { items, page: currentPage, totalPages } = paginate(agents, page);
  const embed = buildAgentListEmbed(items, currentPage, totalPages);
  const paginationRow = buildPaginationRow('agentlist', currentPage, totalPages, '{}');

  await interaction.editReply({
    embeds: [embed],
    components: paginationRow ? [paginationRow] : [],
  });
}

// ── Approval: approve ─────────────────────────────────────────────────────────

async function handleApprove(interaction: ButtonInteraction, approvalId: string) {
  if (!isApprover(interaction.member as any)) {
    await interaction.reply({ content: '❌ You do not have the approver role.', ephemeral: true });
    return;
  }

  await interaction.deferUpdate();
  await paperclip.approveApproval(approvalId);
  await interaction.editReply({
    content: `✅ Approved.`,
    embeds: [],
    components: [],
  });
}

// ── Approval: reject modal ────────────────────────────────────────────────────

async function handleRejectModal(interaction: ButtonInteraction, approvalId: string) {
  if (!isApprover(interaction.member as any)) {
    await interaction.reply({ content: '❌ You do not have the approver role.', ephemeral: true });
    return;
  }

  const modal = new ModalBuilder()
    .setCustomId(`approve:reject:${approvalId}`)
    .setTitle('Reject Approval');

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(
      new TextInputBuilder()
        .setCustomId('reason')
        .setLabel('Reason for rejection')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMaxLength(500)
    )
  );

  await interaction.showModal(modal);
}

// ── Approval: request revision modal ─────────────────────────────────────────

async function handleReviseModal(interaction: ButtonInteraction, approvalId: string) {
  if (!isApprover(interaction.member as any)) {
    await interaction.reply({ content: '❌ You do not have the approver role.', ephemeral: true });
    return;
  }

  const modal = new ModalBuilder()
    .setCustomId(`approve:revise:${approvalId}`)
    .setTitle('Request Revision');

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(
      new TextInputBuilder()
        .setCustomId('feedback')
        .setLabel('Feedback for the agent')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMaxLength(500)
    )
  );

  await interaction.showModal(modal);
}

// ── Approval list: pagination ─────────────────────────────────────────────────

async function handleApproveListPage(interaction: ButtonInteraction) {
  await interaction.deferUpdate();

  const decoded = decodePageId(interaction.customId);
  if (!decoded) {
    await interaction.followUp({ content: 'Invalid pagination state.', ephemeral: true });
    return;
  }

  const { page, context } = decoded;
  const filters = JSON.parse(context) as { status?: ApprovalStatus };

  const [approvals, agents] = await Promise.all([
    paperclip.getApprovals(filters.status),
    paperclip.getAgents(),
  ]);

  const { items, page: currentPage, totalPages } = paginate(approvals, page);
  const embed = buildApprovalListEmbed(items, agents, currentPage, totalPages, filters.status);
  const paginationRow = buildPaginationRow('approvelist', currentPage, totalPages, context);

  await interaction.editReply({
    embeds: [embed],
    components: paginationRow ? [paginationRow] : [],
  });
}

// ── Approval: confirm bulk approve ────────────────────────────────────────────

async function handleConfirmApproveAll(interaction: ButtonInteraction) {
  if (!isAdmin(interaction.member as any)) {
    await interaction.reply({ content: '❌ Admin role required.', ephemeral: true });
    return;
  }

  await interaction.deferUpdate();

  const pending = await paperclip.getApprovals('pending');
  await Promise.all(pending.map((a) => paperclip.approveApproval(a.id)));

  await interaction.editReply({
    content: `✅ Approved ${pending.length} request${pending.length !== 1 ? 's' : ''}.`,
    embeds: [],
    components: [],
  });
}
