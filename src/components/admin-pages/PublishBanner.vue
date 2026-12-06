<template>
    <div class="publish-banner mb-3">
        <!-- Error al consultar estado -->
        <div
            v-if="loadError"
            class="alert alert-secondary d-flex justify-content-between align-items-center py-2 mb-0"
            role="alert"
        >
            <div class="d-flex align-items-center gap-2 small">
                <i class="bi bi-wifi-off"></i>
                <span>No se pudo verificar el estado de publicación: {{ loadError }}</span>
            </div>
            <button type="button" class="btn btn-sm btn-outline-secondary" @click="fetchStatus()">
                Reintentar
            </button>
        </div>

        <!-- Despliegue en proceso -->
        <div
            v-else-if="status?.activeDeployment"
            class="alert alert-info d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 mb-0"
            role="alert"
        >
            <div class="d-flex align-items-center gap-2">
                <div class="spinner-border spinner-border-sm text-info" role="status">
                    <span class="visually-hidden">Publicando...</span>
                </div>
                <div>
                    <strong>Publicando {{ status.activeDeployment.changes_count }} {{ status.activeDeployment.changes_count === 1 ? 'cambio' : 'cambios' }} en la web...</strong>
                    <span class="small text-muted ms-2">
                        Puedes seguir editando normalmente mientras finaliza.
                    </span>
                    <span v-if="status.pendingCount > 0" class="badge bg-warning text-dark ms-2">
                        +{{ status.pendingCount }} pendiente{{ status.pendingCount === 1 ? '' : 's' }} para el próximo deploy
                    </span>
                </div>
            </div>

            <div class="d-flex align-items-center gap-2">
                <button
                    v-if="status.pendingCount > 0"
                    type="button"
                    class="btn btn-sm btn-outline-primary"
                    @click="isSummaryOpen = true"
                >
                    <i class="bi bi-list-check me-1"></i>
                    Ver nuevos pendientes
                </button>
                <button
                    v-if="status.isStaleLock"
                    type="button"
                    class="btn btn-sm btn-outline-danger"
                    :disabled="isSubmitting"
                    @click="handleCancelStale"
                >
                    <i class="bi bi-unlock me-1"></i>
                    Desbloquear
                </button>
            </div>
        </div>

        <!-- Cambios pendientes por publicar -->
        <div
            v-else-if="status && status.pendingCount > 0"
            class="alert alert-warning d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 mb-0"
            role="alert"
        >
            <div class="d-flex align-items-center gap-2">
                <i class="bi bi-exclamation-triangle-fill fs-5"></i>
                <div>
                    <strong>
                        Tienes {{ status.pendingCount }} {{ status.pendingCount === 1 ? 'cambio pendiente' : 'cambios pendientes' }} sin publicar en la web.
                    </strong>
                    <div
                        v-if="status.lastDeployment?.status === 'failed'"
                        class="small text-danger mt-1"
                    >
                        <i class="bi bi-x-circle me-1"></i>
                        Último intento falló: {{ status.lastDeployment.error_message || 'Error desconocido' }}
                    </div>
                </div>
            </div>

            <div class="d-flex align-items-center gap-2">
                <button
                    type="button"
                    class="btn btn-sm btn-outline-dark"
                    @click="isSummaryOpen = true"
                >
                    <i class="bi bi-list-ul me-1"></i>
                    Ver resumen
                </button>
                <button
                    type="button"
                    class="btn btn-sm btn-primary"
                    :disabled="isSubmitting"
                    @click="handlePublish"
                >
                    <i class="bi bi-cloud-arrow-up me-1"></i>
                    Publicar cambios
                </button>
            </div>
        </div>

        <!-- Último despliegue fallido sin cambios en cola -->
        <div
            v-else-if="status?.lastDeployment?.status === 'failed'"
            class="alert alert-danger d-flex justify-content-between align-items-center py-2 mb-0"
            role="alert"
        >
            <div class="d-flex align-items-center gap-2 small">
                <i class="bi bi-x-octagon-fill"></i>
                <span>
                    La última publicación falló ({{ formatDate(status.lastDeployment.finished_at) }}):
                    {{ status.lastDeployment.error_message || 'Error desconocido' }}
                </span>
            </div>
            <button type="button" class="btn btn-sm btn-outline-danger" @click="fetchStatus()">
                Actualizar
            </button>
        </div>

        <!-- Sitio al día -->
        <div
            v-else-if="status"
            class="alert alert-success d-flex justify-content-between align-items-center py-2 mb-0"
            role="alert"
        >
            <div class="d-flex align-items-center gap-2 small">
                <i class="bi bi-check-circle-fill"></i>
                <span>
                    <strong>Sitio web al día.</strong>
                    <template v-if="status.lastDeployment?.finished_at">
                        Última publicación: {{ formatDate(status.lastDeployment.finished_at) }}.
                    </template>
                </span>
            </div>
            <button
                type="button"
                class="btn btn-sm btn-outline-success"
                title="Actualizar estado"
                @click="fetchStatus()"
            >
                <i class="bi bi-arrow-clockwise"></i>
            </button>
        </div>
    </div>

    <!-- Modal de Resumen de Cambios Pendientes -->
    <div
        v-if="isSummaryOpen"
        class="modal fade show d-block"
        tabindex="-1"
        @click="isSummaryOpen = false"
    >
        <div class="modal-dialog modal-dialog-centered modal-lg" @click.stop>
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title fw-bold">
                        <i class="bi bi-list-check me-2"></i>
                        Cambios pendientes de publicación ({{ status?.pendingCount ?? 0 }})
                    </h5>
                    <button
                        type="button"
                        class="btn-close"
                        aria-label="Cerrar"
                        @click="isSummaryOpen = false"
                    ></button>
                </div>

                <div class="modal-body">
                    <p class="text-muted small">
                        Todos estos cambios se aplicarán juntos en una sola publicación del sitio web público.
                    </p>

                    <div class="table-responsive">
                        <table class="table table-sm table-bordered table-striped align-middle mb-0">
                            <thead>
                                <tr>
                                    <th>Tipo</th>
                                    <th>Nombre</th>
                                    <th class="text-center">Acción</th>
                                    <th>Actualizado</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-if="!status || status.pendingChanges.length === 0">
                                    <td colspan="4" class="text-center text-muted py-3">
                                        No hay cambios pendientes.
                                    </td>
                                </tr>
                                <tr v-for="change in status?.pendingChanges" :key="change.id">
                                    <td>{{ formatEntityType(change.entity_type) }}</td>
                                    <td class="fw-medium">{{ change.entity_name }}</td>
                                    <td class="text-center">
                                        <span class="badge" :class="actionBadgeClass(change.action)">
                                            {{ formatAction(change.action) }}
                                        </span>
                                    </td>
                                    <td class="small text-muted">{{ formatDate(change.updated_at) }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <div class="modal-footer">
                    <button
                        type="button"
                        class="btn btn-secondary"
                        @click="isSummaryOpen = false"
                    >
                        Cerrar
                    </button>
                    <button
                        v-if="status && status.pendingCount > 0 && !status.activeDeployment"
                        type="button"
                        class="btn btn-primary"
                        :disabled="isSubmitting"
                        @click="handlePublish"
                    >
                        <i class="bi bi-cloud-arrow-up me-1"></i>
                        Publicar ahora
                    </button>
                </div>
            </div>
        </div>
    </div>
    <div v-if="isSummaryOpen" class="modal-backdrop fade show"></div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import Swal from 'sweetalert2';
import type {
    IPublishStatusSummary,
    PublishChangeAction,
    PublishEntityType,
} from '../../interfaces/publish.interface';

const POLL_INTERVAL_MS = 10_000;

const status = ref<IPublishStatusSummary | null>(null);
const loadError = ref<string | null>(null);
const isSummaryOpen = ref(false);
const isSubmitting = ref(false);

let pollTimer: ReturnType<typeof setInterval> | null = null;
let wasActiveDeployment = false;

const stopPolling = () => {
    if (pollTimer !== null) {
        clearInterval(pollTimer);
        pollTimer = null;
    }
};

const ensurePolling = () => {
    if (pollTimer === null) {
        pollTimer = setInterval(() => {
            fetchStatus(true);
        }, POLL_INTERVAL_MS);
    }
};

const fetchStatus = async (isBackgroundPoll = false) => {
    try {
        const res = await fetch('/api/admin/publish-status', { cache: 'no-store' });
        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || `HTTP ${res.status}`);
        }

        const nextStatus = (await res.json()) as IPublishStatusSummary;
        const isNowActive = Boolean(nextStatus.activeDeployment);

        // Detectar finalización de un despliegue en curso
        if (wasActiveDeployment && !isNowActive && isBackgroundPoll) {
            if (nextStatus.lastDeployment?.status === 'published') {
                Swal.fire({
                    icon: 'success',
                    title: 'Sitio web publicado',
                    text: 'Los cambios ya están visibles en el sitio público.',
                    timer: 4000,
                    showConfirmButton: true,
                });
            } else if (nextStatus.lastDeployment?.status === 'failed') {
                Swal.fire({
                    icon: 'error',
                    title: 'Error en la publicación',
                    text:
                        nextStatus.lastDeployment.error_message ||
                        'Ocurrió un error durante el despliegue. Los cambios volvieron a pendientes.',
                });
            }
        }

        wasActiveDeployment = isNowActive;
        status.value = nextStatus;
        loadError.value = null;

        if (isNowActive) {
            ensurePolling();
        } else {
            stopPolling();
        }
    } catch (error) {
        if (!isBackgroundPoll) {
            loadError.value = error instanceof Error ? error.message : 'Error de conexión';
        }
    }
};

const handlePublish = async () => {
    if (!status.value || status.value.pendingCount === 0) return;

    const count = status.value.pendingCount;
    const confirm = await Swal.fire({
        title: '¿Publicar cambios en la web?',
        text: `Se generará un único despliegue con ${count} ${count === 1 ? 'cambio pendiente' : 'cambios pendientes'}.`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Sí, publicar ahora',
        cancelButtonText: 'Cancelar',
    });

    if (!confirm.isConfirmed) return;

    isSummaryOpen.value = false;
    isSubmitting.value = true;

    try {
        const res = await fetch('/api/admin/publish', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.error || 'No se pudo iniciar la publicación');
        }

        wasActiveDeployment = true;
        await fetchStatus();

        Swal.fire({
            icon: 'info',
            title: 'Publicación iniciada',
            text: 'El sitio público se está regenerando. Puedes seguir trabajando con normalidad.',
            timer: 3500,
            showConfirmButton: true,
        });
    } catch (error) {
        Swal.fire({
            icon: 'error',
            title: 'No se pudo publicar',
            text: error instanceof Error ? error.message : 'Error inesperado',
        });
        await fetchStatus();
    } finally {
        isSubmitting.value = false;
    }
};

const handleCancelStale = async () => {
    const activeId = status.value?.activeDeployment?.id;
    if (!activeId) return;

    const confirm = await Swal.fire({
        title: '¿Desbloquear publicación?',
        text: 'El despliegue lleva más de 15 minutos en proceso. Al desbloquearlo, los cambios volverán a estado pendiente para reintentar.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sí, desbloquear',
        cancelButtonText: 'Cancelar',
    });

    if (!confirm.isConfirmed) return;

    isSubmitting.value = true;
    try {
        const res = await fetch('/api/admin/publish', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'cancel_stale', deploymentId: activeId }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.error || 'No se pudo desbloquear la publicación');
        }

        wasActiveDeployment = false;
        await fetchStatus();
    } catch (error) {
        Swal.fire({
            icon: 'error',
            title: 'Error',
            text: error instanceof Error ? error.message : 'No se pudo desbloquear',
        });
    } finally {
        isSubmitting.value = false;
    }
};

const handleExternalRefresh = () => {
    fetchStatus();
};

const formatEntityType = (type: PublishEntityType): string => {
    const labels: Record<PublishEntityType, string> = {
        project: 'Proyecto',
        category: 'Categoría',
        district: 'Distrito',
    };
    return labels[type] ?? type;
};

const formatAction = (action: PublishChangeAction): string => {
    const labels: Record<PublishChangeAction, string> = {
        create: 'Creado',
        update: 'Editado',
        delete: 'Eliminado',
    };
    return labels[action] ?? action;
};

const actionBadgeClass = (action: PublishChangeAction): string => {
    if (action === 'create') return 'bg-success';
    if (action === 'update') return 'bg-warning text-dark';
    return 'bg-danger';
};

const formatDate = (iso: string | null | undefined): string => {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('es-PE', {
        dateStyle: 'short',
        timeStyle: 'short',
    });
};

onMounted(() => {
    fetchStatus();
    window.addEventListener('publish-status:refresh', handleExternalRefresh);
});

onUnmounted(() => {
    stopPolling();
    window.removeEventListener('publish-status:refresh', handleExternalRefresh);
});
</script>
