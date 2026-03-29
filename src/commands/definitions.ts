import {
  SlashCommandBuilder,
  SlashCommandSubcommandsOnlyBuilder,
} from 'discord.js';

export const issueCommand = new SlashCommandBuilder()
  .setName('issue')
  .setDescription('Manage Paperclip issues')
  .addSubcommand((sub) =>
    sub.setName('new').setDescription('Create a new issue')
  )
  .addSubcommand((sub) =>
    sub
      .setName('view')
      .setDescription('View an issue')
      .addStringOption((opt) =>
        opt
          .setName('id')
          .setDescription('Issue identifier (e.g. GAM-12) or UUID')
          .setRequired(true)
          .setAutocomplete(true)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('list')
      .setDescription('List issues')
      .addStringOption((opt) =>
        opt
          .setName('status')
          .setDescription('Filter by status')
          .addChoices(
            { name: '⬜ Backlog', value: 'backlog' },
            { name: '🔵 Todo', value: 'todo' },
            { name: '🟡 In Progress', value: 'in_progress' },
            { name: '🟠 In Review', value: 'in_review' },
            { name: '✅ Done', value: 'done' },
            { name: '🔴 Blocked', value: 'blocked' }
          )
      )
      .addStringOption((opt) =>
        opt
          .setName('agent')
          .setDescription('Filter by agent')
          .setAutocomplete(true)
      )
      .addStringOption((opt) =>
        opt
          .setName('project')
          .setDescription('Filter by project')
          .setAutocomplete(true)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('comment')
      .setDescription('Add a comment to an issue')
      .addStringOption((opt) =>
        opt
          .setName('id')
          .setDescription('Issue identifier or UUID')
          .setRequired(true)
          .setAutocomplete(true)
      )
      .addStringOption((opt) =>
        opt.setName('text').setDescription('Comment text').setRequired(true)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('close')
      .setDescription('Close an issue')
      .addStringOption((opt) =>
        opt
          .setName('id')
          .setDescription('Issue identifier or UUID')
          .setRequired(true)
          .setAutocomplete(true)
      )
      .addStringOption((opt) =>
        opt.setName('resolution').setDescription('Resolution note (optional)')
      )
  );

export const agentsCommand = new SlashCommandBuilder()
  .setName('agents')
  .setDescription('Monitor and manage Paperclip agents')
  .addSubcommand((sub) =>
    sub.setName('list').setDescription('Show all agents')
  )
  .addSubcommand((sub) =>
    sub
      .setName('status')
      .setDescription('Detailed status for one agent')
      .addStringOption((opt) =>
        opt
          .setName('name')
          .setDescription('Agent name or UUID')
          .setRequired(true)
          .setAutocomplete(true)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('pause')
      .setDescription('Pause an agent (admin only)')
      .addStringOption((opt) =>
        opt
          .setName('name')
          .setDescription('Agent name or UUID')
          .setRequired(true)
          .setAutocomplete(true)
      )
      .addStringOption((opt) =>
        opt.setName('reason').setDescription('Reason for pausing (optional)')
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('resume')
      .setDescription('Resume a paused agent (admin only)')
      .addStringOption((opt) =>
        opt
          .setName('name')
          .setDescription('Agent name or UUID')
          .setRequired(true)
          .setAutocomplete(true)
      )
  );

export const approveCommand = new SlashCommandBuilder()
  .setName('approve')
  .setDescription('Manage Paperclip approval requests')
  .addSubcommand((sub) =>
    sub.setName('list').setDescription('List pending approvals')
  )
  .addSubcommand((sub) =>
    sub
      .setName('view')
      .setDescription('View an approval request')
      .addStringOption((opt) =>
        opt
          .setName('id')
          .setDescription('Approval ID')
          .setRequired(true)
          .setAutocomplete(true)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('all')
      .setDescription('Bulk-approve all pending requests (admin only)')
  );

export const searchCommand = new SlashCommandBuilder()
  .setName('search')
  .setDescription('Search Paperclip')
  .addSubcommand((sub) =>
    sub
      .setName('issues')
      .setDescription('Search issues by keyword')
      .addStringOption((opt) =>
        opt.setName('query').setDescription('Search query').setRequired(true)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('agent')
      .setDescription('All issues for a specific agent')
      .addStringOption((opt) =>
        opt
          .setName('name')
          .setDescription('Agent name')
          .setRequired(true)
          .setAutocomplete(true)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('status')
      .setDescription('All issues with a given status')
      .addStringOption((opt) =>
        opt
          .setName('status')
          .setDescription('Status to filter by')
          .setRequired(true)
          .addChoices(
            { name: '⬜ Backlog', value: 'backlog' },
            { name: '🔵 Todo', value: 'todo' },
            { name: '🟡 In Progress', value: 'in_progress' },
            { name: '🟠 In Review', value: 'in_review' },
            { name: '✅ Done', value: 'done' },
            { name: '🔴 Blocked', value: 'blocked' }
          )
      )
  );

export const commands = [issueCommand, agentsCommand, approveCommand, searchCommand];
