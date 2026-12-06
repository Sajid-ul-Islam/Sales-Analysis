import type { SessionUser } from '@/lib/auth/session';

export type AssignedOutletCode = NonNullable<SessionUser['assignedOutlet']>;

const OUTLET_CODE_TO_POS_NAME: Record<Exclude<AssignedOutletCode, 'ALL'>, string> = {
  MIRPUR: 'Mirpur Outlet POS',
  WARI: 'Wari Branch POS',
  CUMILLA: 'Cumilla Branch POS',
  SYLHET: 'Sylhet Branch POS',
};

export function resolveOutletNameFromCode(code?: SessionUser['assignedOutlet'] | null): string | null {
  if (!code || code === 'ALL') return null;
  return OUTLET_CODE_TO_POS_NAME[code] ?? null;
}

export function isReadOnlyRole(role?: SessionUser['role'] | null): boolean {
  return role === 'readonly';
}

export function canAccessAdminSettings(role?: SessionUser['role'] | null): boolean {
  return role !== 'readonly';
}
