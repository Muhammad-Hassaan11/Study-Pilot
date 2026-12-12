// Pure: the device functions are passed in, so the order can be tested.

/** Shares a temporary file and leaves it where it is: Android answers as soon as an app is chosen, which may read the file
 *  later. The source clears the folder at the next share, when the demo opens, on Remove and on sign-out. Only a share
 *  that failed deletes its file at once. */
export async function sharePdf(make: () => Promise<string>, share: (uri: string) => Promise<void>, drop: (uri: string) => void): Promise<void> {
  const uri = await make();
  try { await share(uri); } catch (e) {
    try { drop(uri); } catch { /* cleared later */ }
    throw e;
  }
}
