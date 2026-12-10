import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClient } from '../api-client.js';
import { seg } from '../api-client.js';

/** Project components (Jira-style): teams, modules or services inside a project. */
export function registerComponentTools(server: McpServer, client: ApiClient) {
  server.tool(
    'list_components',
    'Lista los componentes de un proyecto con su conteo de issues (total y abiertos).',
    { projectId: z.string().describe('ID del proyecto') },
    async ({ projectId }) => {
      const comps = await client.api(`/api/projects/${seg(projectId)}/components`);
      return { content: [{ type: 'text', text: JSON.stringify(comps, null, 2) }] };
    },
  );

  server.tool(
    'create_component',
    'Crea un componente en el proyecto (requiere rol ADMIN).',
    {
      projectId: z.string().describe('ID del proyecto'),
      name: z.string().describe('Nombre (único en el proyecto)'),
      description: z.string().optional().describe('Descripción'),
      color: z.string().optional().describe('Color hex'),
      leadId: z.string().optional().describe('ID del responsable (miembro del proyecto)'),
    },
    async ({ projectId, ...body }) => {
      const comp = await client.api(`/api/projects/${seg(projectId)}/components`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      return { content: [{ type: 'text', text: JSON.stringify(comp, null, 2) }] };
    },
  );

  server.tool(
    'update_component',
    'Actualiza un componente (requiere rol ADMIN).',
    {
      projectId: z.string().describe('ID del proyecto'),
      componentId: z.string().describe('ID del componente'),
      name: z.string().optional(),
      description: z.string().optional(),
      color: z.string().optional(),
      leadId: z.string().nullable().optional().describe('Responsable; null lo quita'),
    },
    async ({ projectId, componentId, ...body }) => {
      const comp = await client.api(`/api/projects/${seg(projectId)}/components/${seg(componentId)}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      });
      return { content: [{ type: 'text', text: JSON.stringify(comp, null, 2) }] };
    },
  );

  server.tool(
    'delete_component',
    'Elimina un componente; sus issues quedan sin él (requiere rol ADMIN).',
    {
      projectId: z.string().describe('ID del proyecto'),
      componentId: z.string().describe('ID del componente'),
    },
    async ({ projectId, componentId }) => {
      await client.api(`/api/projects/${seg(projectId)}/components/${seg(componentId)}`, { method: 'DELETE' });
      return { content: [{ type: 'text', text: `Componente ${componentId} eliminado.` }] };
    },
  );
}
