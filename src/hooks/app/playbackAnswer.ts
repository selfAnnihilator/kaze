/**
 * What to do with a GetPlaybackState answer when it arrives. A newer query
 * supersedes it. If the account changed while it was in flight (at startup the
 * "default" placeholder becomes the signed-in account, or a real sign-in or
 * out), the answer is not applied but asked again for the current account.
 * Dropping it outright left a new window or interface with no song at all
 * ("Select a song to play") while the backend still held it.
 */
export function playbackAnswerFate(askedAccount: string, account: string, queryId: number, latestQueryId: number): "apply" | "newer" | "ask-again" {
  if (queryId !== latestQueryId) return "newer";
  return askedAccount === account ? "apply" : "ask-again";
}
