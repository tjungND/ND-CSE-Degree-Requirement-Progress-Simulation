// A value a plain object holds as its OWN property, never one it inherits
// (red-team RT-218, 2026-12-10). A course number is free text: looked up in a
// plain object — the engine's group assignment, its group choices —
// "constructor" or "__proto__" returned an Object member, which was taken for
// a group code, and every Ph.D. render threw. (Object.hasOwn would say the
// same, but it is newer than Safari 14, which the page still supports.)
export function ownValue(table: object, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(table, key) ? (table as Record<string, unknown>)[key] : undefined;
}
