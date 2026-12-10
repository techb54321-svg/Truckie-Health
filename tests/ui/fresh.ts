/**
 * A clean phone for each test: nothing saved from the test before.
 * The demo driver is only made once and then kept, so a test that taps things would
 * otherwise leave its taps behind for the next test.
 */
export async function freshPhone(): Promise<void> {
  localStorage.clear()
  const stores = await indexedDB.databases()
  await Promise.all(
    stores.map(
      (store) =>
        new Promise<void>((resolve) => {
          if (!store.name) return resolve()
          const request = indexedDB.deleteDatabase(store.name)
          request.onsuccess = () => resolve()
          request.onerror = () => resolve()
          // A store still open from the last test closes itself when asked, then the delete goes ahead.
          request.onblocked = () => {}
        }),
    ),
  )
}
