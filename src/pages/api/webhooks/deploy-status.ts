import type { APIRoute } from 'astro';
import { PublishService } from '../../../services/publish.service';

const getEnvVar = (locals: Record<string, any>, key: string): string | undefined => {
    return locals?.runtime?.env?.[key] ?? (import.meta.env as Record<string, string | undefined>)[key];
};

export const POST: APIRoute = async (context) => {
    const locals = context.locals as Record<string, any>;
    const expectedSecret = getEnvVar(locals, 'DEPLOY_CALLBACK_SECRET');
    const providedSecret = context.request.headers.get('x-deploy-secret');

    if (!expectedSecret || !providedSecret || providedSecret !== expectedSecret) {
        return new Response(JSON.stringify({ error: 'No autorizado' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    try {
        const body = (await context.request.json()) as {
            deployment_id?: number | string;
            status?: string;
            error_message?: string | null;
        };

        const deploymentId = Number(body.deployment_id);
        const status = body.status;

        if (!Number.isInteger(deploymentId) || deploymentId <= 0) {
            return new Response(JSON.stringify({ error: 'deployment_id inválido' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        if (status !== 'published' && status !== 'failed') {
            return new Response(JSON.stringify({ error: 'status debe ser "published" o "failed"' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        const publishService = new PublishService();
        await publishService.completeDeployment(deploymentId, status, body.error_message ?? null);

        return new Response(JSON.stringify({ ok: true }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error al procesar el webhook de despliegue';
        return new Response(JSON.stringify({ error: message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }
};
