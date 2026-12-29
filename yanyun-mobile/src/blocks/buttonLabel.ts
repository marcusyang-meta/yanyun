// Server copy for a few detail entries still carries a leading
// pictograph (shared with web); the mobile register drops it so
// compact pills stay text-only. Presentation only: the label
// itself remains server-composed.
export function stripLeadingPictograph(label: string): string {
  return label.replace(/^[\p{Extended_Pictographic}\uFE0F]+\s*/u, '');
}
