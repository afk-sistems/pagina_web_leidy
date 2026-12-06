import type { SupabaseClient } from '@supabase/supabase-js';
import type {
    IPendingChange,
    IPublishDeployment,
    IPublishStatusSummary,
    IRecordPendingChangeInput,
    PublishChangeAction,
} from '../interfaces/publish.interface';
import { supabase as defaultSupabase } from '../lib/supabase';

const STALE_LOCK_MINUTES = 15;

export class PublishService {
    private readonly deploymentsTable = 'tbl_publish_deployments';
    private readonly changesTable = 'tbl_pending_changes';
    private readonly client: SupabaseClient;

    constructor(client: SupabaseClient = defaultSupabase) {
        this.client = client;
    }

    /**
     * Registra un cambio pendiente para ser publicado en el próximo deploy.
     * Si ya existe un cambio 'pending' para la misma entidad, lo actualiza
     * para mantener un resumen limpio sin duplicados.
     */
    async recordPendingChange(input: IRecordPendingChangeInput): Promise<IPendingChange> {
        const now = new Date().toISOString();

        const { data: existing, error: findError } = await this.client
            .from(this.changesTable)
            .select('*')
            .eq('entity_type', input.entity_type)
            .eq('entity_id', input.entity_id)
            .eq('status', 'pending')
            .maybeSingle();

        if (findError) throw findError;

        if (existing) {
            // Si la entidad fue creada y aún no se publica, una edición posterior
            // sigue representándose como 'create' en el resumen.
            const nextAction: PublishChangeAction =
                existing.action === 'create' && input.action === 'update'
                    ? 'create'
                    : input.action;

            const { data: updated, error: updateError } = await this.client
                .from(this.changesTable)
                .update({
                    entity_name: input.entity_name,
                    action: nextAction,
                    created_by: input.created_by ?? existing.created_by,
                    updated_at: now,
                })
                .eq('id', existing.id)
                .select('*')
                .single();

            if (updateError) throw updateError;
            return updated as IPendingChange;
        }

        const { data: inserted, error: insertError } = await this.client
            .from(this.changesTable)
            .insert({
                entity_type: input.entity_type,
                entity_id: input.entity_id,
                entity_name: input.entity_name,
                action: input.action,
                status: 'pending',
                deployment_id: null,
                created_by: input.created_by ?? null,
                created_at: now,
                updated_at: now,
            })
            .select('*')
            .single();

        if (insertError) throw insertError;
        return inserted as IPendingChange;
    }

    /**
     * Obtiene el resumen actual de publicación para alimentar las alertas
     * del Back Office (pendientes, deploy activo y último resultado).
     */
    async getPublishStatus(): Promise<IPublishStatusSummary> {
        const [pendingRes, activeRes, lastRes] = await Promise.all([
            this.client
                .from(this.changesTable)
                .select('*')
                .eq('status', 'pending')
                .order('updated_at', { ascending: false }),
            this.client
                .from(this.deploymentsTable)
                .select('*')
                .eq('status', 'in_progress')
                .order('started_at', { ascending: false })
                .limit(1)
                .maybeSingle(),
            this.client
                .from(this.deploymentsTable)
                .select('*')
                .in('status', ['published', 'failed'])
                .order('started_at', { ascending: false })
                .limit(1)
                .maybeSingle(),
        ]);

        if (pendingRes.error) throw pendingRes.error;
        if (activeRes.error) throw activeRes.error;
        if (lastRes.error) throw lastRes.error;

        const pendingChanges = (pendingRes.data ?? []) as IPendingChange[];
        const activeDeployment = (activeRes.data ?? null) as IPublishDeployment | null;
        const lastDeployment = (lastRes.data ?? null) as IPublishDeployment | null;

        let isStaleLock = false;
        if (activeDeployment) {
            const elapsedMs = Date.now() - new Date(activeDeployment.started_at).getTime();
            isStaleLock = elapsedMs > STALE_LOCK_MINUTES * 60 * 1000;
        }

        return {
            pendingCount: pendingChanges.length,
            pendingChanges,
            activeDeployment,
            lastDeployment,
            isStaleLock,
        };
    }

    /**
     * Inicia un lote de publicación: verifica que no exista otro en curso,
     * crea el registro en tbl_publish_deployments y congela los cambios
     * actualmente pendientes asociándolos a este deployment_id.
     */
    async startDeployment(triggeredBy?: string | null): Promise<{
        deployment: IPublishDeployment;
        changesCount: number;
    }> {
        const { data: active, error: activeError } = await this.client
            .from(this.deploymentsTable)
            .select('id')
            .eq('status', 'in_progress')
            .limit(1)
            .maybeSingle();

        if (activeError) throw activeError;
        if (active) {
            throw new Error('Ya existe una publicación en proceso. Espera a que finalice.');
        }

        const { data: pendingRows, error: pendingError } = await this.client
            .from(this.changesTable)
            .select('id')
            .eq('status', 'pending');

        if (pendingError) throw pendingError;

        const pendingIds = (pendingRows ?? []).map((row: { id: number }) => row.id);
        if (pendingIds.length === 0) {
            throw new Error('No hay cambios pendientes por publicar.');
        }

        const now = new Date().toISOString();

        const { data: deployment, error: createError } = await this.client
            .from(this.deploymentsTable)
            .insert({
                status: 'in_progress',
                changes_count: pendingIds.length,
                triggered_by: triggeredBy ?? null,
                started_at: now,
            })
            .select('*')
            .single();

        if (createError) throw createError;

        const { error: lockChangesError } = await this.client
            .from(this.changesTable)
            .update({
                status: 'in_progress',
                deployment_id: deployment.id,
                updated_at: now,
            })
            .in('id', pendingIds)
            .eq('status', 'pending');

        if (lockChangesError) {
            await this.client
                .from(this.deploymentsTable)
                .update({
                    status: 'failed',
                    finished_at: new Date().toISOString(),
                    error_message: 'No se pudieron bloquear los cambios pendientes para el despliegue.',
                })
                .eq('id', deployment.id);
            throw lockChangesError;
        }

        return {
            deployment: deployment as IPublishDeployment,
            changesCount: pendingIds.length,
        };
    }

    /**
     * Cierra un despliegue en proceso como 'published' o 'failed'.
     * Si falla, revierte los cambios a 'pending' evitando colisiones con
     * ediciones nuevas registradas mientras el deploy estaba en curso.
     */
    async completeDeployment(
        deploymentId: number,
        outcome: 'published' | 'failed',
        errorMessage?: string | null
    ): Promise<void> {
        const now = new Date().toISOString();

        const { error: updateDeploymentError } = await this.client
            .from(this.deploymentsTable)
            .update({
                status: outcome,
                finished_at: now,
                error_message: outcome === 'failed' ? (errorMessage ?? 'Error durante la publicación') : null,
            })
            .eq('id', deploymentId);

        if (updateDeploymentError) throw updateDeploymentError;

        if (outcome === 'published') {
            const { error: publishChangesError } = await this.client
                .from(this.changesTable)
                .update({
                    status: 'published',
                    updated_at: now,
                })
                .eq('deployment_id', deploymentId)
                .eq('status', 'in_progress');

            if (publishChangesError) throw publishChangesError;
            return;
        }

        // En caso de fallo, revisamos cada cambio en proceso de este deploy.
        const { data: inProgressRows, error: fetchError } = await this.client
            .from(this.changesTable)
            .select('id, entity_type, entity_id')
            .eq('deployment_id', deploymentId)
            .eq('status', 'in_progress');

        if (fetchError) throw fetchError;

        const rows = (inProgressRows ?? []) as Array<{
            id: number;
            entity_type: string;
            entity_id: number;
        }>;

        for (const row of rows) {
            const { data: newerPending, error: checkError } = await this.client
                .from(this.changesTable)
                .select('id')
                .eq('entity_type', row.entity_type)
                .eq('entity_id', row.entity_id)
                .eq('status', 'pending')
                .maybeSingle();

            if (checkError) throw checkError;

            if (newerPending) {
                // Ya existe un cambio posterior pendiente para la misma entidad;
                // eliminamos la fila antigua del deploy fallido para evitar duplicados.
                const { error: deleteError } = await this.client
                    .from(this.changesTable)
                    .delete()
                    .eq('id', row.id);

                if (deleteError) throw deleteError;
            } else {
                const { error: revertError } = await this.client
                    .from(this.changesTable)
                    .update({
                        status: 'pending',
                        deployment_id: null,
                        updated_at: now,
                    })
                    .eq('id', row.id);

                if (revertError) throw revertError;
            }
        }
    }

    /**
     * Desbloquea un despliegue que excedió el tiempo esperado en 'in_progress'.
     */
    async cancelStaleDeployment(deploymentId: number, reason?: string): Promise<void> {
        await this.completeDeployment(
            deploymentId,
            'failed',
            reason ?? 'La publicación superó el tiempo máximo de espera y fue cancelada manualmente.'
        );
    }
}
