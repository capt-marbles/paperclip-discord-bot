import {
  ChatInputCommandInteraction,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} from 'discord.js';
import { paperclip } from '../index.js';
import { buildApprovalEmbed, buildApprovalListEmbed, buildApprovalActionRow } from '../embeds/approval.js';
import { paginate, buildPaginationRow } from '../utils/pagination.js';
import { isAdmin } from '../utils/auth.js';

export async function handleApproveCommand(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();

  switch (sub) {
    case 'list': return handleList(interaction);
    case 'view': return handleView(interaction);
    case 'all':  return handleAll(interaction);
    default:
      await interaction.reply({ content: 'Unknown subcommand.', ephemeral: true });
  }
}

// ── /approve list ─────────────────────────────────────────────────────────────

async function handleList(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const [approvals, agents] = await Promise.all([
    paperclip.getApprovals('pending'),
    paperclip.getAgents(),
  ]);

  const { items, page, totalPages } = paginate(approvals, 1);
  const embed = buildApprovalListEmbed(items, agents, page, totalPages, 'pending');
  const paginationRow = buildPaginationRow('approvelist', page, totalPages, '{"status":"pending"}');

  await interaction.editReply({
    embeds: [embed],
    components: paginationRow ? [paginationRow] : [],
  });
}

// ── /approve view ─────────────────────────────────────────────────────────────

async function handleView(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  const id = interaction.options.getString('id', true);
  const approval = await paperclip.getApproval(id);

  const agents = await paperclip.getAgents();
  const agent = approval.agentId
    ? (agents.find((a) => a.id === approval.agentId) ?? null)
    : null;

  const embed = buildApprovalEmbed(approval, agent);
  const row = buildApprovalActionRow(approval);

  await interaction.editReply({ embeds: [embed], components: [row] });
}

// ── /approve all ──────────────────────────────────────────────────────────────

async function handleAll(interaction: ChatInputCommandInteraction) {
  if (!isAdmin(interaction.member as any)) {
    await interaction.reply({ content: '❌ Admin role required.', ephemeral: true });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  const pending = await paperclip.getApprovals('pending');

  if (pending.length === 0) {
    await interaction.editReply({ content: 'ℹ️ No pending approvals.' });
    return;
  }

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`approve:confirm-all`)
      .setLabel(`Approve all ${pending.length}`)
      .setEmoji('✅')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId('approve:cancel')
      .setLabel('Cancel')
      .setStyle(ButtonStyle.Secondary),
  );

  await interaction.editReply({
    content: `⚠️ Approve **all ${pending.length} pending** requests?`,
    components: [row],
  });
}
