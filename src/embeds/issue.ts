import {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Colors,
} from 'discord.js';
import type { Issue, Agent, Project } from '../api/paperclip.js';
import {
  STATUS_EMOJI,
  PRIORITY_EMOJI,
  relativeTime,
  truncate,
} from '../utils/format.js';

const STATUS_COLOR: Record<string, number> = {
  backlog: Colors.Greyple,
  todo: Colors.Blue,
  in_progress: Colors.Yellow,
  in_review: Colors.Orange,
  done: Colors.Green,
  blocked: Colors.Red,
};

export function buildIssueEmbed(
  issue: Issue,
  agent?: Agent | null,
  project?: Project | null
): EmbedBuilder {
  const statusLabel = issue.status.replace('_', ' ').toUpperCase();
  const priorityEmoji = PRIORITY_EMOJI[issue.priority] ?? '▶️';
  const statusEmoji = STATUS_EMOJI[issue.status] ?? '⬜';

  const embed = new EmbedBuilder()
    .setColor(STATUS_COLOR[issue.status] ?? Colors.Greyple)
    .setTitle(`${statusEmoji} ${issue.identifier} · ${truncate(issue.title, 80)}`)
    .addFields(
      {
        name: 'Status',
        value: `${statusEmoji} ${statusLabel}`,
        inline: true,
      },
      {
        name: 'Priority',
        value: `${priorityEmoji} ${issue.priority}`,
        inline: true,
      },
      {
        name: 'Agent',
        value: agent ? agent.name : '_unassigned_',
        inline: true,
      }
    );

  if (project) {
    embed.addFields({ name: 'Project', value: project.name, inline: true });
  }

  if (issue.description) {
    embed.addFields({
      name: 'Description',
      value: truncate(issue.description, 500),
    });
  }

  if (issue.blockedReason) {
    embed.addFields({ name: '🔴 Blocked reason', value: issue.blockedReason });
  }

  embed.setFooter({
    text: `Created ${relativeTime(issue.createdAt)} · Updated ${relativeTime(issue.updatedAt)}`,
  });

  return embed;
}

export function buildIssueActionRow(issue: Issue): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`issue:thread:${issue.id}`)
      .setLabel('Open Thread')
      .setEmoji('💬')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`issue:close:${issue.id}`)
      .setLabel('Close')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`issue:comment:${issue.id}`)
      .setLabel('Comment')
      .setEmoji('📝')
      .setStyle(ButtonStyle.Primary)
  );
}

export function buildIssueListEmbed(
  issues: Issue[],
  page: number,
  totalPages: number,
  agents: Agent[],
  filterLabel?: string
): EmbedBuilder {
  const agentMap = new Map(agents.map((a) => [a.id, a.name]));

  const lines = issues.map((i) => {
    const emoji = STATUS_EMOJI[i.status] ?? '⬜';
    const agentName = i.assigneeAgentId
      ? (agentMap.get(i.assigneeAgentId) ?? 'unknown')
      : 'unassigned';
    return `${emoji} **${i.identifier}** ${truncate(i.title, 40)} · _${agentName}_`;
  });

  const embed = new EmbedBuilder()
    .setColor(Colors.Blue)
    .setTitle(`📋 Issues${filterLabel ? ` · ${filterLabel}` : ''} (${issues.length})`)
    .setDescription(lines.length ? lines.join('\n') : '_No issues found._');

  if (totalPages > 1) {
    embed.setFooter({ text: `Page ${page} of ${totalPages}` });
  }

  return embed;
}
