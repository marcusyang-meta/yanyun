// Preserve the server's roster order and match the same names on both clients.
export function searchMembers<T extends { displayName: string }>(members: readonly T[], input: string) {
  const normalize = (name: string) => name.normalize('NFKC').trim().toLowerCase();
  const query = normalize(input);
  return query ? members.filter(member => normalize(member.displayName).includes(query)) : members;
}
