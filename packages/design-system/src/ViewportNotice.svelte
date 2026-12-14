<script lang="ts">
import Logo from "./Logo.svelte";

type Props =
  | {
      presentation: "welcome";
      guidance: string;
      invitation?: string;
      links: readonly { readonly label: string; readonly href: string }[];
    }
  | {
      presentation: "interruption";
      guidance: string;
      paused: boolean;
    };

let props: Props = $props();
const welcomeTitleId = $props.id();
</script>

{#if props.presentation === "welcome"}
  <section class="welcome" aria-labelledby={welcomeTitleId}>
    <div class="identity" aria-hidden="true"><Logo size="lg" /></div>
    <div class="message">
      <h1 id={welcomeTitleId}>Welcome to Void Drift</h1>
      <p>{props.guidance}</p>
      {#if props.invitation}
        <p>{props.invitation}</p>
      {/if}
    </div>
    {#if props.links.length}
      <nav aria-label="Discover Void Drift">
        {#each props.links as link}
          <a class="text-link action-link" href={link.href}>{link.label}</a>
        {/each}
      </nav>
    {/if}
  </section>
{:else}
  <div class="interruption" role="status" aria-live="polite" aria-atomic="true">
    <h2>More room needed</h2>
    {#if props.paused}
      <p>Flight is paused.</p>
    {/if}
    <p>{props.guidance}</p>
  </div>
{/if}

<style>
.welcome,
.interruption {
  color: var(--color-text);
  font-family: var(--font-family-ui);
  line-height: var(--line-height-ui);
  min-width: 0;
  overflow-wrap: anywhere;
}
.welcome {
  display: grid;
  gap: var(--spacing-lg);
  justify-items: center;
  margin-inline: auto;
  text-align: center;
  width: min(100%, 38rem);
}
.identity {
  color: var(--color-brand);
}
.message,
.interruption {
  display: grid;
  gap: var(--spacing-md);
  min-width: 0;
}
.message {
  justify-items: center;
}
.interruption {
  gap: var(--spacing-sm);
}
h1,
h2,
p {
  margin: 0;
}
h1,
h2 {
  font-family: var(--font-family-display);
  font-weight: var(--font-weight-display);
  line-height: var(--line-height-heading);
}
h1 {
  font-size: var(--font-size-display);
  letter-spacing: var(--tracking-display);
  text-wrap: balance;
}
h2 {
  font-size: var(--font-size-heading);
}
p {
  font-size: var(--font-size-body);
}
.message p {
  max-width: 50ch;
  text-wrap: pretty;
}
nav {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-sm);
  justify-content: center;
  min-width: 0;
}
</style>
