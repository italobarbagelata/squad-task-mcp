import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClient } from '../api-client.js';
import { seg } from '../api-client.js';

export function registerLabelTools(server: McpServer, client: ApiClient) {
  server.tool(
    'list_labels',
    'Lista etiquetas. Con projectId: las del proyecto más las globales antiguas.',
    { projectId: z.string().optional().describe('ID del proyecto (recomendado: las etiquetas son por proyecto)') },
    async ({ projectId }) => {
      const labels = await client.api(projectId ? `/api/labels?projectId=${encodeURIComponent(projectId)}` : '/api/labels');
      return { content: [{ type: 'text', text: JSON.stringify(labels, null, 2) }] };
    },
  );

  server.tool(
    'create_label',
    'Crea una nueva etiqueta.',
    {
      name: z.string().describe('Nombre de la etiqueta'),
      color: z.string().optional().describe('Color hex (ej: "#EF4444")'),
      projectId: z.string().optional().describe('Proyecto dueño de la etiqueta. Sin él queda global, y eso solo lo puede hacer un admin global'),
    },
    async ({ name, color, projectId }) => {
      const label = await client.api('/api/labels', {
        method: 'POST',
        body: JSON.stringify({ name, color, projectId }),
      });
      return { content: [{ type: 'text', text: JSON.stringify(label, null, 2) }] };
    },
  );

  server.tool(
    'delete_label',
    'Elimina una etiqueta.',
    { labelId: z.string().describe('ID de la etiqueta a eliminar') },
    async ({ labelId }) => {
      await client.api(`/api/labels/${seg(labelId)}`, { method: 'DELETE' });
      return { content: [{ type: 'text', text: `Etiqueta ${labelId} eliminada.` }] };
    },
  );
}
