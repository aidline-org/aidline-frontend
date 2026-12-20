/** A read that either returned a value (which may be "nothing there") or failed. */
export type ReadResult<T> = { status: 'ok'; value: T } | { status: 'failed' };

/**
 * Runs a read and keeps a failure apart from its value. Contract reads return
 * null when there is nothing on chain and throw when the RPC cannot be reached,
 * so callers can tell "none" from "could not check".
 */
export async function tryRead<T>(read: () => Promise<T>): Promise<ReadResult<T>> {
  try {
    return { status: 'ok', value: await read() };
  } catch {
    return { status: 'failed' };
  }
}
