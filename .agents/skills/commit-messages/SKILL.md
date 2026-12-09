---
name: commit-messages
description: Prepare meaningful Conventional Commit messages when committing or squash-merging.
---
# Commit messages
- Stage the whole checkout; other sessions' in-flight work belongs to the snapshot.
- Commit normally. Lefthook checks the staged files and message on commit, then verifies outgoing commits on push. Fix forward if a check fails; do not bypass it.
- Do not require a separate verification run before committing. See [development and verification](../../../docs/development.md#which-checks-to-run) for the push and release gates.
- Name the headline change; the type describes it, not every hunk.
- Follow the repository's commitlint configuration for message syntax.
- Use feat for capabilities and fix for corrected behavior.
- Choose other types according to the actual change, not its size.
- Describe the resulting change in a concise imperative summary.
- Explain non-obvious reasons and consequences in the body.
- Mark incompatible contracts with ! and a BREAKING CHANGE footer.
- Explain the break and migration, including saved-data or replay impacts.
- Preserve release-significant details when squashing commits.
- Check meaning against the diff; a passing linter only establishes structure.
