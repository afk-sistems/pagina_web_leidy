export type PublishEntityType = 'project' | 'category' | 'district';

export type PublishChangeAction = 'create' | 'update' | 'delete';

export type PendingChangeStatus = 'pending' | 'in_progress' | 'published';

export type DeploymentStatus = 'in_progress' | 'published' | 'failed';

export interface IPublishDeployment {
    id: number;
    status: DeploymentStatus;
    changes_count: number;
    triggered_by: string | null;
    started_at: string;
    finished_at: string | null;
    error_message: string | null;
}

export interface IPendingChange {
    id: number;
    entity_type: PublishEntityType;
    entity_id: number;
    entity_name: string;
    action: PublishChangeAction;
    status: PendingChangeStatus;
    deployment_id: number | null;
    created_by: string | null;
    created_at: string;
    updated_at: string;
}

export interface IRecordPendingChangeInput {
    entity_type: PublishEntityType;
    entity_id: number;
    entity_name: string;
    action: PublishChangeAction;
    created_by?: string | null;
}

export interface IPublishStatusSummary {
    pendingCount: number;
    pendingChanges: IPendingChange[];
    activeDeployment: IPublishDeployment | null;
    lastDeployment: IPublishDeployment | null;
    isStaleLock: boolean;
}
