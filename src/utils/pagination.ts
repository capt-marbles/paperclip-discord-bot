import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';

const PAGE_SIZE = 10;

export function paginate<T>(items: T[], page: number): {
  items: T[];
  page: number;
  totalPages: number;
} {
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  return {
    items: items.slice(start, start + PAGE_SIZE),
    page: safePage,
    totalPages,
  };
}

/** Encode page state into a button custom_id — no Redis needed */
export function encodePageId(prefix: string, page: number, context: string): string {
  return `${prefix}:${page}:${context}`;
}

export function decodePageId(customId: string): {
  prefix: string;
  page: number;
  context: string;
} | null {
  const parts = customId.split(':');
  if (parts.length < 3) return null;
  const [prefix, pageStr, ...rest] = parts;
  const page = parseInt(pageStr, 10);
  if (isNaN(page)) return null;
  return { prefix, page, context: rest.join(':') };
}

export function buildPaginationRow(
  prefix: string,
  page: number,
  totalPages: number,
  context: string
): ActionRowBuilder<ButtonBuilder> | null {
  if (totalPages <= 1) return null;

  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(encodePageId(prefix, page - 1, context))
      .setLabel('◀ Prev')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page <= 1),
    new ButtonBuilder()
      .setCustomId(encodePageId(prefix, page + 1, context))
      .setLabel('Next ▶')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page >= totalPages)
  );
}
