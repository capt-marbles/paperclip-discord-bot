import type { GuildMember } from 'discord.js';
import { config } from './config.js';

export function isApprover(member: GuildMember): boolean {
  if (!config.discord.approverRoleId) return true; // open if not configured
  return member.roles.cache.has(config.discord.approverRoleId);
}

export function isAdmin(member: GuildMember): boolean {
  if (!config.discord.botAdminRoleId) return true;
  return member.roles.cache.has(config.discord.botAdminRoleId);
}
