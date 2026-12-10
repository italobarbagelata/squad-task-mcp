import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ApiClient } from '../api-client.js';
import { seg } from '../api-client.js';

const text = (data: unknown) => ({ content: [{ type: 'text' as const, text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }] });

const TEMPLATES = ['classic', 'start_stop_continue', 'mad_sad_glad', 'four_ls', 'sailboat', 'blank'] as const;

/** xretro: retrospective boards (columns of post-its, votes, action items). */
export function registerRetroTools(server: McpServer, client: ApiClient) {
  server.tool(
    'list_retros',
    'Lista retrospectivas (xretro). Sin projectId lista las de todos tus proyectos. Incluye fase, sprint, tarjetas y acciones abiertas.',
    {
      projectId: z.string().optional().describe('ID del proyecto (opcional)'),
      phase: z.enum(['open', 'write', 'group', 'vote', 'discuss', 'closed']).optional().describe('open = no cerradas'),
      q: z.string().optional().describe('Buscar por título'),
    },
    async ({ projectId, phase, q }) => {
      const qs = new URLSearchParams();
      if (phase) qs.set('phase', phase);
      if (q) qs.set('q', q);
      const url = projectId ? `/api/projects/${seg(projectId)}/retros?${qs}` : `/api/retros?${qs}`;
      return text(await client.api(url));
    },
  );

  server.tool(
    'get_retro',
    'Devuelve una retro completa: columnas, tarjetas (con votos y comentarios), acciones y acciones pendientes de retros anteriores. Con format=md devuelve un resumen en Markdown.',
    {
      projectId: z.string().describe('ID del proyecto'),
      retroId: z.string().describe('ID de la retro'),
      format: z.enum(['json', 'md']).optional().describe('json (default) o md'),
    },
    async ({ projectId, retroId, format }) => {
      const base = `/api/projects/${seg(projectId)}/retros/${seg(retroId)}`;
      if (format === 'md') return text(await client.apiText(`${base}/export?format=md`));
      return text(await client.api(base));
    },
  );

  server.tool(
    'create_retro',
    'Crea una retro desde una plantilla (requiere rol MEMBER). Devuelve el tablero creado.',
    {
      projectId: z.string().describe('ID del proyecto'),
      title: z.string().describe('Título, p. ej. "Retro Sprint 24"'),
      template: z.enum(TEMPLATES).optional().describe('Plantilla de columnas (default classic)'),
      retroDate: z.string().optional().describe('Fecha YYYY-MM-DD (default hoy)'),
      sprintId: z.string().optional().describe('Sprint al que pertenece'),
      maxVotes: z.number().int().min(0).max(50).optional().describe('Votos por persona (0 = ilimitados)'),
      anonymous: z.boolean().optional().describe('Tarjetas anónimas'),
      hideCards: z.boolean().optional().describe('Ocultar tarjetas de otros mientras se escribe'),
    },
    async ({ projectId, maxVotes, anonymous, hideCards, ...rest }) => {
      const settings: Record<string, unknown> = {};
      if (maxVotes !== undefined) settings.maxVotes = maxVotes;
      if (anonymous !== undefined) settings.anonymous = anonymous;
      if (hideCards !== undefined) settings.hideCards = hideCards;
      const board = await client.api(`/api/projects/${seg(projectId)}/retros`, {
        method: 'POST',
        body: JSON.stringify({ ...rest, settings: Object.keys(settings).length ? settings : undefined }),
      });
      return text(board);
    },
  );

  server.tool(
    'add_retro_card',
    'Agrega un post-it a una columna de la retro (fase escribir o agrupar).',
    {
      projectId: z.string().describe('ID del proyecto'),
      retroId: z.string().describe('ID de la retro'),
      columnId: z.string().describe('ID de la columna (ver get_retro)'),
      text: z.string().describe('Texto de la tarjeta'),
    },
    async ({ projectId, retroId, columnId, text: body }) => {
      const state = await client.api<{ cards: { id: string; text: string | null }[] }>(
        `/api/projects/${seg(projectId)}/retros/${seg(retroId)}/cards`,
        { method: 'POST', body: JSON.stringify({ columnId, text: body }) },
      );
      const card = state.cards.filter((c) => c.text === body).at(-1);
      return text({ created: card ?? null });
    },
  );

  server.tool(
    'set_retro_phase',
    'Cambia la fase de la retro: write, group, vote, discuss o closed (solo facilitador o admin).',
    {
      projectId: z.string().describe('ID del proyecto'),
      retroId: z.string().describe('ID de la retro'),
      phase: z.enum(['write', 'group', 'vote', 'discuss', 'closed']),
    },
    async ({ projectId, retroId, phase }) => {
      const state = await client.api<{ board: { phase: string } }>(`/api/projects/${seg(projectId)}/retros/${seg(retroId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ phase }),
      });
      return text(`Fase actual: ${state.board.phase}`);
    },
  );

  server.tool(
    'list_retro_actions',
    'Lista las acciones de las retros. Por defecto solo las abiertas; sin projectId, de todos tus proyectos.',
    {
      projectId: z.string().optional().describe('ID del proyecto (opcional)'),
      includeDone: z.boolean().optional().describe('Incluir también las cerradas'),
    },
    async ({ projectId, includeDone }) => {
      const open = includeDone ? 'false' : 'true';
      const url = projectId ? `/api/projects/${seg(projectId)}/retro-actions?open=${open}` : `/api/retros/actions?open=${open}`;
      return text(await client.api(url));
    },
  );

  server.tool(
    'add_retro_action',
    'Agrega una acción (compromiso) a la retro, con responsable y fecha opcionales.',
    {
      projectId: z.string().describe('ID del proyecto'),
      retroId: z.string().describe('ID de la retro'),
      text: z.string().describe('Acción acordada'),
      assigneeId: z.string().optional().describe('Responsable (miembro del proyecto)'),
      dueDate: z.string().optional().describe('Fecha YYYY-MM-DD'),
      cardId: z.string().optional().describe('Tarjeta de la que surge'),
    },
    async ({ projectId, retroId, ...body }) => {
      const state = await client.api<{ actions: unknown[] }>(`/api/projects/${seg(projectId)}/retros/${seg(retroId)}/actions`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      return text(state.actions.at(-1));
    },
  );

  server.tool(
    'update_retro_action',
    'Actualiza una acción de retro: marcarla hecha, cambiar texto, responsable o fecha.',
    {
      projectId: z.string().describe('ID del proyecto'),
      actionId: z.string().describe('ID de la acción'),
      done: z.boolean().optional(),
      text: z.string().optional(),
      assigneeId: z.string().nullable().optional(),
      dueDate: z.string().nullable().optional(),
    },
    async ({ projectId, actionId, ...body }) => text(await client.api(
      `/api/projects/${seg(projectId)}/retro-actions/${seg(actionId)}`,
      { method: 'PATCH', body: JSON.stringify(body) },
    )),
  );

  server.tool(
    'create_issue_from_retro_action',
    'Convierte una acción de retro en un ticket del proyecto (mismo responsable y fecha) y los deja vinculados.',
    {
      projectId: z.string().describe('ID del proyecto'),
      actionId: z.string().describe('ID de la acción'),
      type: z.string().optional().describe('Tipo de issue (default task)'),
      priority: z.string().optional().describe('Prioridad (default medium)'),
    },
    async ({ projectId, actionId, type, priority }) => text(await client.api(
      `/api/projects/${seg(projectId)}/retro-actions/${seg(actionId)}/issue`,
      { method: 'POST', body: JSON.stringify({ type, priority }) },
    )),
  );
}
