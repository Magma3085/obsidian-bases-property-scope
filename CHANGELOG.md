# Changelog

## 0.1.0

- Initial local build for review.
- Scope the Bases filter property picker and toolbar Properties menu to properties relevant to the active Base.
- Add folder fallback, Shift-click bypass, command toggle and settings.
- Ignore folders excluded by `not` / `!file.inFolder(...)` when building the fallback scope.
- Include folder filters declared on individual views, including the runtime `view.query` shape.
- Cache parsed `.base` configs by path and cached folder property scans; use folder subtrees instead of scanning the whole vault on each search keystroke.
- Keep the scoped result from falling back to the full vault when exclusions empty the whitelist.
- Harden path normalization and negative `file.inFolder` parsing.
