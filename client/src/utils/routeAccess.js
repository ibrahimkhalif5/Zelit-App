export const hasAnyRole = (role, allowedRoles) => !allowedRoles?.length || allowedRoles.includes(role);
