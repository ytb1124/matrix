export function formatAdminIdentity(name: string, email: string | null): string {
  return email && email !== name ? `${name} (${email})` : name;
}
