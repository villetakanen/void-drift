import "@void-drift/design-system/styles/reset.css";
import "@void-drift/design-system/styles/tokens.css";
import Dialog from "@void-drift/design-system/Dialog.svelte";
import ViewportNotice from "@void-drift/design-system/ViewportNotice.svelte";
import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import { fromStore, writable } from "svelte/store";
import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

const guidance = "Use a larger screen or resize the window.";

test("An interruption isolates Welcome discovery and restores it on recovery", async ({
  onTestFinished,
}) => {
  const host = document.createElement("div");
  document.body.append(host);
  const welcome = mount(ViewportNotice, {
    target: host,
    props: {
      presentation: "welcome",
      guidance,
      links: [
        { label: "Explore", href: "#explore" },
        { label: "About", href: "#about" },
      ],
    },
  });
  flushSync();
  let component: ReturnType<typeof mount> | undefined;
  onTestFinished(async () => {
    if (component) await unmount(component);
    await unmount(welcome);
    host.remove();
  });

  const navigate = vi.fn((event: Event) => event.preventDefault());
  host.addEventListener("click", navigate);
  const initialUrl = location.href;
  await userEvent.keyboard("{Tab}");
  await expect
    .element(page.getByRole("link", { name: "Explore" }))
    .toHaveFocus();
  await userEvent.keyboard("{Tab}");
  await expect.element(page.getByRole("link", { name: "About" })).toHaveFocus();

  const target = document.createElement("div");
  host.append(target);
  const paused = writable(false);
  const pauseState = fromStore(paused);
  component = mount(Dialog, {
    target,
    props: {
      label: "Space interruption",
      children: createRawSnippet(() => ({
        render: () => "<div></div>",
        setup(element) {
          const notice = mount(ViewportNotice, {
            target: element,
            props: {
              presentation: "interruption",
              guidance,
              get paused() {
                return pauseState.current;
              },
            },
          });
          return () => {
            void unmount(notice);
          };
        },
      })),
    },
  });
  flushSync();
  const dialog = page.getByRole("dialog");
  await expect.element(dialog.getByRole("status")).toHaveTextContent(guidance);
  expect(dialog.element().textContent?.toLowerCase()).not.toContain("paused");
  expect(dialog.element().querySelectorAll("a")).toHaveLength(0);
  flushSync(() => paused.set(true));
  expect(dialog.element().textContent?.toLowerCase()).toContain("paused");
  flushSync(() => paused.set(false));
  expect(dialog.element().textContent?.toLowerCase()).not.toContain("paused");
  for (const key of [
    "{Escape}",
    "{Tab}",
    "{Enter}",
    "{Shift>}{Tab}{/Shift}",
    "[Space]",
  ]) {
    await userEvent.keyboard(key);
    expect(dialog.element().contains(document.activeElement)).toBe(true);
  }
  expect(navigate).not.toHaveBeenCalled();
  expect(location.href).toBe(initialUrl);

  await unmount(component);
  component = undefined;
  await expect.element(page.getByRole("link", { name: "About" })).toHaveFocus();
  await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
  await expect
    .element(page.getByRole("link", { name: "Explore" }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(navigate).toHaveBeenCalledTimes(1);
});
