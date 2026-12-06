import type { APIRoute } from 'astro';
import { PublishService } from '../../../services/publish.service';

export const GET: APIRoute = async () => {
    try {
        const publishService = new PublishService();
        const status = await publishService.getPublishStatus();

        return new Response(JSON.stringify(status), {
            status: 200,
            headers: {
                'Content-Type': 'application/json',
                'Cache-Control': 'no-store',
            },
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Error al consultar el estado de publicación';
        return new Response(JSON.stringify({ error: message }), {
            status: 500,
            headers: { 'Content-Type': 'application/json' },
        });
    }
};
