// Partition a snapshot without mutating cached query rows or changing
// the authored order of tasks within either group.
export function pendingFirst<T extends { checked: boolean }>(items: readonly T[]): T[] {
  return [...items.filter(item => !item.checked), ...items.filter(item => item.checked)];
}
