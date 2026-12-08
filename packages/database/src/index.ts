export type TenantStatus = "pending" | "active" | "suspended" | "archived";

export interface DatabaseRecordBase {
  id: string;
  tenant_id: string;
  created_at: string;
  updated_at: string;
}
