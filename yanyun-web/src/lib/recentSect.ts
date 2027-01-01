// Store only the public slug. Resolve its current name from the catalogue.
export function recentSect(userId?: string) {
  try { return userId ? localStorage.getItem('yy_recent_sect.' + userId) : null; }
  catch { return null; }
}

export function rememberSect(userId: string, slug: string) {
  try { localStorage.setItem('yy_recent_sect.' + userId, slug); }
  catch { /* Optional on devices with storage disabled. */ }
}
