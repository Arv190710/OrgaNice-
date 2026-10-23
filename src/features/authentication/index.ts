import { Persona, Role } from '@/lib/types';

export type { Persona, Role };

export class AuthService {
  static isPrivilegedRole(role: Role): boolean {
    return [
      'PLATFORM_ADMIN',
      'INSTITUTION_ADMIN',
      'ORG_OWNER',
      'ORG_ADMIN',
      'TREASURER',
    ].includes(role);
  }

  static canManageFinance(role: Role): boolean {
    return ['PLATFORM_ADMIN', 'INSTITUTION_ADMIN', 'ORG_OWNER', 'TREASURER'].includes(role);
  }

  static canManageEvents(role: Role): boolean {
    return ['PLATFORM_ADMIN', 'ORG_OWNER', 'ORG_ADMIN', 'EVENT_MANAGER'].includes(role);
  }
}
