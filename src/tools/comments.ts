import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClient } from '../api-client.js';
import { seg } from '../api-client.js';

export function registerCommentTools(server: McpServer, client: ApiClient) {
  server.tool(
    'list_comments',
    'Lista todos los comentarios de un issue, ordenados cronológicamente.',
    { issueId: z.string().describe('ID del issue') },
    async ({ issueId }) => {
      const comments = await client.api(`/api/issues/${seg(issueId)}/comments`);
      return { content: [{ type: 'text', text: JSON.stringify(comments, null, 2) }] };
    },
  );

  server.tool(
    'add_comment',
    'Agrega un comentario a un issue. Útil para documentar decisiones, dejar notas o comunicar progreso.',
    {
      issueId: z.string().describe('ID del issue'),
      content: z.string().describe('Contenido del comentario'),
      parentId: z.string().optional().describe('ID del comentario al que responde (hilo de un nivel)'),
    },
    async ({ issueId, content, parentId }) => {
      const comment = await client.api(`/api/issues/${seg(issueId)}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content, parentId }),
      });
      return { content: [{ type: 'text', text: JSON.stringify(comment, null, 2) }] };
    },
  );

  server.tool(
    'react_to_comment',
    'Agrega o quita (toggle) una reacción a un comentario: 👍 ❤️ 🎉 😄 😮 😢 🚀 👀 ✅',
    {
      issueId: z.string().describe('ID del issue'),
      commentId: z.string().describe('ID del comentario'),
      emoji: z.enum(['👍', '❤️', '🎉', '😄', '😮', '😢', '🚀', '👀', '✅']).describe('Reacción'),
    },
    async ({ issueId, commentId, emoji }) => {
      const comment = await client.api(`/api/issues/${seg(issueId)}/comments/${seg(commentId)}/reactions`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      });
      return { content: [{ type: 'text', text: JSON.stringify(comment, null, 2) }] };
    },
  );
}
