import type { ModalSubmitInteraction } from 'discord.js';
import { paperclip } from '../index.js';
import { buildIssueEmbed, buildIssueActionRow } from '../embeds/issue.js';
import type { IssuePriority } from '../api/paperclip.js';

const VALID_PRIORITIES = new Set<IssuePriority>(['low', 'medium', 'high', 'critical']);

export async function handleModalSubmit(interaction: ModalSubmitInteraction) {
  const { customId } = interaction;

  if (customId === 'issue:new') {
    return handleNewIssueModal(interaction);
  }

  if (customId.startsWith('issue:comment:')) {
    return handleCommentModal(interaction);
  }

  if (customId.startsWith('approve:reject:')) {
    return handleRejectModal(interaction);
  }

  if (customId.startsWith('approve:revise:')) {
    return handleReviseModal(interaction);
  }

  await interaction.reply({ content: `Unknown modal: ${customId}`, ephemeral: true });
}

// ── Issue: new ────────────────────────────────────────────────────────────────

async function handleNewIssueModal(interaction: ModalSubmitInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const title = interaction.fields.getTextInputValue('title').trim();
  const description = interaction.fields.getTextInputValue('description').trim() || undefined;
  const priorityRaw = interaction.fields.getTextInputValue('priority').trim().toLowerCase() as IssuePriority;
  const priority: IssuePriority = VALID_PRIORITIES.has(priorityRaw) ? priorityRaw : 'medium';
  const assigneeRaw = interaction.fields.getTextInputValue('assignee').trim();

  let assigneeAgentId: string | undefined;
  if (assigneeRaw) {
    try {
      const agent = await paperclip.resolveAgent(assigneeRaw);
      assigneeAgentId = agent.id;
    } catch {
      await interaction.editReply({ content: `❌ Agent not found: "${assigneeRaw}"` });
      return;
    }
  }

  const issue = await paperclip.createIssue({ title, description, priority, assigneeAgentId });

  const embed = buildIssueEmbed(issue, null, null);
  const row = buildIssueActionRow(issue);

  await interaction.editReply({
    content: `✅ Created **${issue.identifier}**`,
    embeds: [embed],
    components: [row],
  });
}

// ── Issue: inline comment (from button) ───────────────────────────────────────

async function handleCommentModal(interaction: ModalSubmitInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const issueId = interaction.customId.replace('issue:comment:', '');
  const body = interaction.fields.getTextInputValue('body').trim();

  const issue = await paperclip.resolveIssue(issueId);
  await paperclip.commentOnIssue(issue.id, body);

  await interaction.editReply({ content: `✅ Comment added to **${issue.identifier}**.` });
}

// ── Approval: reject with feedback (from button) ──────────────────────────────

async function handleRejectModal(interaction: ModalSubmitInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const approvalId = interaction.customId.replace('approve:reject:', '');
  const reason = interaction.fields.getTextInputValue('reason').trim();

  await paperclip.rejectApproval(approvalId, reason);
  await interaction.editReply({ content: `❌ Approval rejected.` });
}

// ── Approval: request revision (from button) ──────────────────────────────────

async function handleReviseModal(interaction: ModalSubmitInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const approvalId = interaction.customId.replace('approve:revise:', '');
  const feedback = interaction.fields.getTextInputValue('feedback').trim();

  await paperclip.requestRevision(approvalId, feedback);
  await interaction.editReply({ content: `📝 Revision requested.` });
}
