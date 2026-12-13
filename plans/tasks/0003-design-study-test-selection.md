# Select tests by the design-studies package boundary

Use changed paths under `packages/design-studies/` to scope test selection in [the verification selector](../../scripts/verify-selection.mjs). [Factory Repair 4](../../docs/epics/factory-repair-4/work-package.md) proposes this package. The selector can exercise its path before studies move there.

## Acceptance

| Changed paths supplied to verification | Expected test selection |
| --- | --- |
| Only paths inside `packages/design-studies/`, including prose, artwork and executable components | Every selected test belongs to that package. With no package tests, select zero tests. |
| A study component and a Core source file | Include every test selected for the Core change alone. |
| Only paths outside `packages/design-studies/` | Preserve existing test selection, including Vitest Browser and Firestore rules triggers. |

Verify these cases through the selector used by `pnpm verify`. Keep the existing non-test checks for each change.
