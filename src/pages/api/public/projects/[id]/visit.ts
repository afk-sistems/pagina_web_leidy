import type { APIRoute } from 'astro';
import { ProjectService } from '../../../../../services/project.service';

const getCorsHeaders = (locals: Record<string, any>): Record<string, string> => {
    const allowedOrigin =
        locals?.runtime?.env?.PUBLIC_SITE_ORIGIN ??
        (import.meta.env as Record<string, string | undefined>).PUBLIC_SITE_ORIGIN ??
        '*';

    return {
        'Access-Control-Allow-Origin': allowedOrigin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
    };
};

export const OPTIONS: APIRoute = async (context) => {
    return new Response(null, {
        status: 204,
        headers: getCorsHeaders(context.locals as Record<string, any>),
    });
};

export const POST: APIRoute = async (context) => {
    const corsHeaders = getCorsHeaders(context.locals as Record<string, any>);
    const projectId = Number(context.params.id);

    if (!Number.isInteger(projectId) || projectId <= 0) {
        return new Response(JSON.stringify({ error: 'ID de proyecto inválido' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
    }

    try {
        await new ProjectService().registerVisit(projectId);
        return new Response(JSON.stringify({ ok: true }), {
            status: 200,
            headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
    } catch {
        return new Response(JSON.stringify({ error: 'No se pudo registrar la visita' }), {
            status: 500,
            headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
    }
};
