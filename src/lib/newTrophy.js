/*
 * «+1» på Troféhylla i menyen etter at et spill har fått Platinum,
 * til hylla er besøkt. Ligger i sessionStorage, så det overlever at siden
 * lastes på nytt etter lagring.
 */
const KEY = 'thorphy.nyttTrofe';
export const NEW_TROPHY_EVENT = 'thorphy:nytt-trofe';

export function markNewTrophy() {
  try {
    sessionStorage.setItem(KEY, '1');
  } catch {
    /* ikke kritisk */
  }
  window.dispatchEvent(new Event(NEW_TROPHY_EVENT));
}
export function clearNewTrophy() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ikke kritisk */
  }
  window.dispatchEvent(new Event(NEW_TROPHY_EVENT));
}
export function hasNewTrophy() {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
