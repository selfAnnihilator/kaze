/**
 * Marks <html data-hidden> while the window is minimized or on another workspace, so
 * looping decorations (the playing pulse) pause there and resume when it is visible again.
 * One event listener, no React state.
 */
export function trackPageVisibility(doc: Document = document): () => void {
  const sync = () => {
    if (doc.hidden) doc.documentElement.dataset.hidden = "";
    else delete doc.documentElement.dataset.hidden;
  };
  sync();
  doc.addEventListener("visibilitychange", sync);
  return () => doc.removeEventListener("visibilitychange", sync);
}
