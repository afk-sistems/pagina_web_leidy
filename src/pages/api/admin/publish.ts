import type { APIRoute } from 'astro';
import { PublishService } from '../../../services/publish.service';

const getEnvVar = (locals: Record<string, any>, key: string): string | undefined => {
    return locals?.runtime?.env?.[key] ?? (import.meta.env as Record<string, string | undefined>)[key];
};

export const POST: APIRoute = async (context) => {
    const publishService = new PublishService();

    let body: { action?: string; deploymentId?: number } = {};
    try {
        const text = await context.request.text();
        if (text) {
            body = JSON.parse(text);
        }
    } catch {
        return new Response(JSON.stringify({ error: 'Cuerpo JSON inválido' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    // Acción opcional para desbloquear despliegues colgados (> 15 min)
    if (body.action === 'cancel_stale') {
        if (!body.deploymentId) {
            return new Response(JSON.stringify({ error: 'Se requiere deploymentId' }), {
                status: 400,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        try {
            await publishService.cancelStaleDeployment(Number(body.deploymentId));
            return new Response(JSON.stringify({ ok: true }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
            });
        } catch (error) {
            const message = error instanceof Error ? error.message : 'No se pudo desbloquear la publicación';
            return new Response(JSON.stringify({ error: message }), {
                status: 500,
                headers: { 'Content-Type': 'application/json' },
            });
        }
    }

    const locals = context.locals as Record<string, any>;
    const githubToken = getEnvVar(locals, 'GITHUB_TOKEN');
    const githubOwner = getEnvVar(locals, 'GITHUB_OWNER');
    const githubRepo = getEnvVar(locals, 'GITHUB_REPO_WEB');
    const workflowFile = getEnvVar(locals, 'GITHUB_WORKFLOW_FILE') || 'deploy.yml';
    const githubBranch = getEnvVar(locals, 'GITHUB_BRANCH') || 'main';

    if (!githubToken || !githubOwner || !githubRepo) {
        return new Response(
            JSON.stringify({
                error: 'Faltan variables de entorno de GitHub (GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO_WEB).',
            }),
            {
                status: 500,
                headers: { 'Content-Type': 'application/json' },
            }
        );
    }

    let deploymentId: number | null = null;

    try {
        const triggeredBy: string | null = locals?.user?.email ?? null;
        const { deployment, changesCount } = await publishService.startDeployment(triggeredBy);
        deploymentId = deployment.id;

        const dispatchUrl = `https://api.github.com/repos/${githubOwner}/${githubRepo}/actions/workflows/${workflowFile}/dispatches`;
        const ghResponse = await fetch(dispatchUrl, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${githubToken}`,
                Accept: 'application/vnd.github+json',
                'X-GitHub-Api-Version': '2022-11-28',
                'User-Agent': 'admin-leidy-worker',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                ref: githubBranch,
                inputs: {
                    deployment_id: String(deployment.id),
                },
            }),
        });

        if (!ghResponse.ok) {
            const detail = await ghResponse.text().catch(() => '');
            const errMsg = `GitHub Actions devolvió HTTP ${ghResponse.status}${detail ? `: ${detail.slice(0, 200)}` : ''}`;
            await publishService.completeDeployment(deployment.id, 'failed', errMsg);
            return new Response(JSON.stringify({ error: errMsg }), {
                status: 502,
                headers: { 'Content-Type': 'application/json' },
            });
        }

        return new Response(JSON.stringify({ deployment, changesCount }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error al iniciar la publicación';

        if (deploymentId !== null) {
            await publishService.completeDeployment(deploymentId, 'failed', message).catch(() => {});
        }

        const statusCode =
            message.includes('Ya existe una publicación') || message.includes('No hay cambios pendientes')
                ? 409
                : 500;

        return new Response(JSON.stringify({ error: message }), {
            status: statusCode,
            headers: { 'Content-Type': 'application/json' },
        });
    }
};
