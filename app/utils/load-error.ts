// What a reader can do about a failed request. A response with a server status
// means the server failed, so the reader's connection is fine; a request with
// no status never reached the server.
export function loadErrorText(error: unknown): string {
  const status =
    typeof error === "object" && error !== null ? Reflect.get(error, "statusCode") : undefined;
  if (typeof status === "number" && status >= 500) {
    return "El servidor no pudo leer los datos. Inténtalo de nuevo en unos minutos.";
  }
  return "Revisa tu conexión e inténtalo de nuevo.";
}
