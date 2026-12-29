/** Reports whether an activity intersects the viewport and its document is visible. */
export function activityVisibility(
  node: HTMLElement,
  callback: (active: boolean) => void,
) {
  let intersecting = false;
  const report = () =>
    callback(intersecting && document.visibilityState === "visible");
  const observer = new IntersectionObserver((entries) => {
    const entry = entries.at(-1);
    if (entry) {
      intersecting = entry.isIntersecting;
      report();
    }
  });
  observer.observe(node);
  document.addEventListener("visibilitychange", report);
  report();
  return {
    destroy() {
      observer.disconnect();
      document.removeEventListener("visibilitychange", report);
    },
  };
}
