// All five tabs share the same content edges, including landscape safe areas.
export function personalInsets(insets: { top: number; left: number; right: number; bottom: number }, clearance: number) {
  return {
    paddingTop: insets.top + 16,
    paddingLeft: insets.left + 20,
    paddingRight: insets.right + 20,
    paddingBottom: insets.bottom + clearance,
  };
}
