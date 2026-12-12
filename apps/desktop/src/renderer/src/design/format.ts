export function formatHotkeyLabel(hotkey: string): string {
  if (hotkey === "RightAlt") return "Right Alt";
  if (hotkey === "AnyAlt") return "Left or Right Alt";
  if (hotkey === "LeftAlt") return "Left Alt";
  if (hotkey === "RightCtrl") return "Right Ctrl";
  return hotkey;
}
