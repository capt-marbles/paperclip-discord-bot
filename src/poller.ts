import { Client, TextChannel, EmbedBuilder, Colors } from 'discord.js';
import { paperclip } from './index.js';
import { config } from './utils/config.js';
import { buildApprovalEmbed, buildApprovalActionRow } from './embeds/approval.js';
import { buildAgentEmbed } from './embeds/agent.js';
import { buildIssueEmbed } from './embeds/issue.js';
import { AGENT_STATUS_EMOJI, STATUS_EMOJI } from './utils/format.js';

// ── State ─────────────────────────────────────────────────────────────────────

const seen = {
  approvalIds: new Set<string>(),
  errorAgentIds: new Set<string>(),
  blockedIssueIds: new Set<string>(),
  doneIssueIds: new Set<string>(),
};

// ── Boot ──────────────────────────────────────────────────────────────────────

/** Seed seen sets from current state so we don't flood channels on startup. */
async function seed() {
  const [approvals, agents, blockedIssues, doneIssues] = await Promise.all([
    paperclip.getApprovals('pending'),
    paperclip.getAgents(),
    paperclip.getIssues({ status: 'blocked' }),
    paperclip.getIssues({ status: 'done' }),
  ]);

  approvals.forEach((a) => seen.approvalIds.add(a.id));
  agents.filter((a) => a.status === 'error').forEach((a) => seen.errorAgentIds.add(a.id));
  blockedIssues.forEach((i) => seen.blockedIssueIds.add(i.id));
  doneIssues.forEach((i) => seen.doneIssueIds.add(i.id));

  console.log(
    `[poller] seeded — ${seen.approvalIds.size} approvals, ` +
    `${seen.errorAgentIds.size} errored agents, ` +
    `${seen.blockedIssueIds.size} blocked issues, ` +
    `${seen.doneIssueIds.size} done issues`
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function getChannel(client: Client, channelId: string | undefined): TextChannel | null {
  if (!channelId) return null;
  const ch = client.channels.cache.get(channelId);
  return ch instanceof TextChannel ? ch : null;
}

// ── Poll tick ─────────────────────────────────────────────────────────────────

async function tick(client: Client) {
  const [approvals, agents, blockedIssues, doneIssues] = await Promise.all([
    paperclip.getApprovals('pending'),
    paperclip.getAgents(),
    paperclip.getIssues({ status: 'blocked' }),
    paperclip.getIssues({ status: 'done' }),
  ]);

  const allAgents = agents; // reuse for embed lookups

  // ── New pending approvals ────────────────────────────────────────────────
  const approvalChannel = getChannel(client, config.discord.approvalChannelId);
  for (const approval of approvals) {
    if (seen.approvalIds.has(approval.id)) continue;
    seen.approvalIds.add(approval.id);

    if (!approvalChannel) continue;
    const agent = approval.agentId
      ? (allAgents.find((a) => a.id === approval.agentId) ?? null)
      : null;

    await approvalChannel.send({
      content: `🔔 **New approval request** from ${agent?.name ?? 'an agent'}`,
      embeds: [buildApprovalEmbed(approval, agent)],
      components: [buildApprovalActionRow(approval)],
    });
  }

  const notifChannel = getChannel(client, config.discord.notificationsChannelId);

  // ── Agents entering error state ──────────────────────────────────────────
  for (const agent of agents) {
    if (agent.status !== 'error') {
      // Clear from set when recovered so re-errors are re-notified
      seen.errorAgentIds.delete(agent.id);
      continue;
    }
    if (seen.errorAgentIds.has(agent.id)) continue;
    seen.errorAgentIds.add(agent.id);

    if (!notifChannel) continue;
    await notifChannel.send({
      content: `🔴 **Agent error:** ${agent.name}`,
      embeds: [buildAgentEmbed(agent)],
    });
  }

  // ── Issues becoming blocked ──────────────────────────────────────────────
  for (const issue of blockedIssues) {
    if (seen.blockedIssueIds.has(issue.id)) continue;
    seen.blockedIssueIds.add(issue.id);

    if (!notifChannel) continue;
    const agent = issue.assigneeAgentId
      ? (allAgents.find((a) => a.id === issue.assigneeAgentId) ?? null)
      : null;

    await notifChannel.send({
      content: `🔴 **Issue blocked:** ${issue.identifier}`,
      embeds: [buildIssueEmbed(issue, agent, null)],
    });
  }

  // Clean up stale blocked issue IDs (issue was unblocked)
  const currentBlockedIds = new Set(blockedIssues.map((i) => i.id));
  for (const id of seen.blockedIssueIds) {
    if (!currentBlockedIds.has(id)) seen.blockedIssueIds.delete(id);
  }

  // ── Issues completed (done) ──────────────────────────────────────────────
  for (const issue of doneIssues) {
    if (seen.doneIssueIds.has(issue.id)) continue;
    seen.doneIssueIds.add(issue.id);

    if (!notifChannel) continue;
    const agent = issue.assigneeAgentId
      ? (allAgents.find((a) => a.id === issue.assigneeAgentId) ?? null)
      : null;

    await notifChannel.send({
      content: `✅ **Issue completed:** ${issue.identifier}`,
      embeds: [buildIssueEmbed(issue, agent, null)],
    });
  }
}

// ── Start ─────────────────────────────────────────────────────────────────────

export async function startPoller(client: Client) {
  try {
    await seed();
  } catch (err) {
    console.error('[poller] seed failed:', err);
    return;
  }

  const intervalMs = config.poll.intervalMs;
  console.log(`[poller] started — polling every ${intervalMs / 1000}s`);

  setInterval(async () => {
    try {
      await tick(client);
    } catch (err) {
      console.error('[poller] tick error:', err);
    }
  }, intervalMs);
}
