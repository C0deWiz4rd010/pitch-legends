/**
 * The controller the player holds. Browsers leave gaps in the list (after reconnecting it is often in the second place), and a device
 * without the standard layout, a wheel or a virtual one, may be listed before it.
 */
export function connectedGamepad(): Gamepad | null {
  let first: Gamepad | null = null;
  for (const pad of typeof navigator === 'undefined' ? [] : navigator.getGamepads?.() ?? []) {
    if (!pad || pad.connected === false) continue;
    if (pad.mapping === 'standard') return pad;
    first ??= pad;
  }
  return first;
}
