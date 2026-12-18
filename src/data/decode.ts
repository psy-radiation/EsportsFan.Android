export function check(valid: unknown): asserts valid {
  if (!valid) throw new Error("Invalid match response");
}
export function record(value: unknown) {
  check(value && typeof value === "object" && !Array.isArray(value));
  return value as Record<string, unknown>;
}
export function integer(value: unknown) {
  check(typeof value === "number" && Number.isSafeInteger(value));
  return value;
}
export function text(value: unknown) {
  check(typeof value === "string");
  return value;
}
export function flag(value: unknown) {
  check(typeof value === "boolean");
  return value;
}
export function time(value: unknown) {
  const stamp = text(value);
  check(Number.isFinite(Date.parse(stamp)));
  return stamp;
}
export function optional<T>(value: unknown, decode: (v: unknown) => T) {
  return value === null ? null : decode(value);
}
export function rows<T>(value: unknown, decode: (v: unknown) => T) {
  check(Array.isArray(value));
  return value.map(decode);
}
