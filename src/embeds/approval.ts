import {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Colors,
} from 'discord.js';
import type { Approval, Agent } from '../api/paperclip.js';
import { APPROVAL_STATUS_EMOJI, relativeTime, truncate } from '../utils/format.js';

const STATUS_COLOR: Record<string, number> = {
  pending: Colors.Yellow,
  approved: Colors.Green,
  rejected: Colors.Red,
  revision_requested: Colors.Orange,
};

export function buildApprovalEmbed(approval: Approval, agent?: Agent | null): EmbedBuilder {
  const statusEmoji = APPROVAL_STATUS_EMOJI[approval.status] ?? '❓';
  const statusLabel = approval.status.replace('_', ' ').toUpperCase();

  const embed = new EmbedBuilder()
    .setColor(STATUS_COLOR[approval.status] ?? Colors.Grey)
    .setTitle(`${statusEmoji} ${approval.identifier} · ${truncate(approval.title, 80)}`)
    .addFields(
      { name: 'Status', value: `${statusEmoji} ${statusLabel}`, inline: true },
      { name: 'Agent', value: agent ? agent.name : '_unknown_', inline: true },
    );

  if (approval.description) {
    embed.addFields({ name: 'Description', value: truncate(approval.description, 500) });
  }

  if (approval.confidence !== null) {
    const pct = Math.round((approval.confidence ?? 0) * 100);
    embed.addFields({ name: 'Agent confidence', value: `${pct}%`, inline: true });
  }

  if (approval.payload && Object.keys(approval.payload).length > 0) {
    const preview = JSON.stringify(approval.payload, null, 2);
    embed.addFields({
      name: 'Payload',
      value: '```json\n' + truncate(preview, 900) + '\n```',
    });
  }

  embed.setFooter({ text: `Created ${relativeTime(approval.createdAt)} · Updated ${relativeTime(approval.updatedAt)}` });

  return embed;
}

export function buildApprovalActionRow(approval: Approval): ActionRowBuilder<ButtonBuilder> {
  const isPending = approval.status === 'pending';

  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`approve:yes:${approval.id}`)
      .setLabel('Approve')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Success)
      .setDisabled(!isPending),
    new ButtonBuilder()
      .setCustomId(`approve:no:${approval.id}`)
      .setLabel('Reject')
      .setEmoji('❌')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(!isPending),
    new ButtonBuilder()
      .setCustomId(`approve:revise:${approval.id}`)
      .setLabel('Request Revision')
      .setEmoji('📝')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(!isPending),
  );
}

export function buildApprovalListEmbed(
  approvals: Approval[],
  agents: Agent[],
  page: number,
  totalPages: number,
  filterLabel?: string,
): EmbedBuilder {
  const agentMap = new Map(agents.map((a) => [a.id, a.name]));

  const lines = approvals.map((a) => {
    const emoji = APPROVAL_STATUS_EMOJI[a.status] ?? '❓';
    const agentName = a.agentId ? (agentMap.get(a.agentId) ?? 'unknown') : 'unknown';
    return `${emoji} **${a.identifier}** ${truncate(a.title, 50)} · _${agentName}_`;
  });

  const pendingCount = approvals.filter((a) => a.status === 'pending').length;

  const embed = new EmbedBuilder()
    .setColor(pendingCount > 0 ? Colors.Yellow : Colors.Green)
    .setTitle(`📋 Approvals${filterLabel ? ` · ${filterLabel}` : ''} (${approvals.length})`)
    .setDescription(lines.length ? lines.join('\n') : '_No approvals found._');

  if (totalPages > 1) {
    embed.setFooter({ text: `Page ${page} of ${totalPages}` });
  }

  return embed;
}
