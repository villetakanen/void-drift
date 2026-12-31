<script lang="ts">
import SideSheet from "../src/SideSheet.svelte";
import Workbench from "../src/Workbench.svelte";
import WorkbenchPane from "../src/WorkbenchPane.svelte";
import WorkbenchSplit from "../src/WorkbenchSplit.svelte";
</script>

<Workbench>
  {#snippet toolbar()}
    <button type="button">Toolbar</button>
  {/snippet}
  <WorkbenchSplit sizes="200px minmax(0, 1fr)">
    <WorkbenchPane title="Editor" scroll={true}>
      {#snippet actions()}
        <button type="button">Action</button>
      {/snippet}
      {#snippet footer()}
        <button type="button">Footer</button>
      {/snippet}
      <input aria-label="Draft" value="initial">
      <div style="height: 800px">Last result</div>
    </WorkbenchPane>
    <WorkbenchSplit direction="vertical" sizes="minmax(0, 2fr) minmax(0, 1fr)">
      <WorkbenchPane label="Preview">
        {#snippet sheet()}
          <SideSheet title="Settings" label="Preview settings"
            ><input aria-label="Setting"></SideSheet
          >
        {/snippet}
        <div data-preview style="width: 100%; height: 100%">Preview</div>
      </WorkbenchPane>
      <WorkbenchPane label="Results">Results</WorkbenchPane>
    </WorkbenchSplit>
  </WorkbenchSplit>
</Workbench>
