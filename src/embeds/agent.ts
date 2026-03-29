import { EmbedBuilder, Colors } from 'discord.js';
import type { Agent, Company } from '../api/paperclip.js';
import {
  AGENT_STATUS_EMOJI,
  relativeTime,
  budgetBar,
  centsToUsd,
} from '../utils/format.js';

const STATUS_COLOR: Record<string, number> = {
  idle: Colors.Yellow,
  running: Colors.Green,
  paused: Colors.Grey,
  error: Colors.Red,
};

export function buildAgentEmbed(agent: Agent, company?: Company | null): EmbedBuilder {
  const statusEmoji = AGENT_STATUS_EMOJI[agent.status] ?? '❓';
  const statusLabel = agent.status.toUpperCase();

  const embed = new EmbedBuilder()
    .setColor(STATUS_COLOR[agent.status] ?? Colors.Grey)
    .setTitle(`${statusEmoji} ${agent.name}`)
    .setDescription(`**${agent.title}**`)
    .addFields(
      { name: 'Status', value: `${statusEmoji} ${statusLabel}`, inline: true },
      { name: 'Adapter', value: agent.adapterType, inline: true },
      {
        name: 'Budget',
        value: company
          ? `${centsToUsd(agent.spentMonthlyCents)} / ${centsToUsd(company.budgetMonthlyCents)}\n${budgetBar(agent.spentMonthlyCents, company.budgetMonthlyCents)}`
          : centsToUsd(agent.spentMonthlyCents),
        inline: false,
      }
    );

  if (agent.pauseReason) {
    embed.addFields({ name: '⏸️ Pause reason', value: agent.pauseReason });
  }

  if (agent.pausedAt) {
    embed.addFields({ name: 'Paused', value: relativeTime(agent.pausedAt), inline: true });
  }

  const heartbeat = agent.lastHeartbeatAt
    ? relativeTime(agent.lastHeartbeatAt)
    : '_never_';
  embed.addFields({ name: 'Last heartbeat', value: heartbeat, inline: true });

  embed.setFooter({ text: `Created ${relativeTime(agent.createdAt)}` });

  return embed;
}

export function buildAgentListEmbed(agents: Agent[], page: number, totalPages: number): EmbedBuilder {
  const lines = agents.map((a) => {
    const emoji = AGENT_STATUS_EMOJI[a.status] ?? '❓';
    const heartbeat = a.lastHeartbeatAt ? relativeTime(a.lastHeartbeatAt) : 'never';
    const budget = a.budgetMonthlyCents > 0
      ? ` · ${centsToUsd(a.spentMonthlyCents)}/${centsToUsd(a.budgetMonthlyCents)}`
      : '';
    return `${emoji} **${a.name}** — ${a.title}${budget} · _${heartbeat}_`;
  });

  const runningCount = agents.filter((a) => a.status === 'running').length;
  const errorCount = agents.filter((a) => a.status === 'error').length;

  const embed = new EmbedBuilder()
    .setColor(errorCount > 0 ? Colors.Red : Colors.Blue)
    .setTitle(`🤖 Agents (${agents.length}) · ${runningCount} running${errorCount > 0 ? ` · ${errorCount} errored` : ''}`)
    .setDescription(lines.length ? lines.join('\n') : '_No agents found._');

  if (totalPages > 1) {
    embed.setFooter({ text: `Page ${page} of ${totalPages}` });
  }

  return embed;
}
