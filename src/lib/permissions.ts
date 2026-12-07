import type { RoleName } from "@/lib/constants";

/**
 * Role-based access (report §5):
 *  ADMIN  - full access, including delete, users, audit log, backups and imports
 *  STAFF  - add and edit, no delete
 *  VIEWER - read-only
 */
export type Permission = "read" | "write" | "delete" | "admin";

const MATRIX: Record<RoleName, Permission[]> = {
  ADMIN: ["read", "write", "delete", "admin"],
  STAFF: ["read", "write"],
  VIEWER: ["read"],
};

export function can(role: RoleName | string | null | undefined, permission: Permission): boolean {
  if (!role || !(role in MATRIX)) return false;
  return MATRIX[role as RoleName].includes(permission);
}
