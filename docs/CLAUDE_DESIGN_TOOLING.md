# Claude Code Design Tooling Setup

The supplied anti-generic UI guidelines are useful as a design brief. Do not blindly install every social-media skill name mentioned in a post. Many overlap, differ in quality and may inject conflicting design systems or instructions.

## Recommended minimal setup

### 1. Anthropic official Frontend Design plugin

In Claude Code, use the current plugin commands from Anthropic's documentation. The repository/source reviewed for this pack is:

- https://github.com/anthropics/claude-plugins-official
- https://docs.anthropic.com/en/docs/claude-code/plugins

At the time of research, the marketplace workflow was:

```text
/plugin marketplace add anthropics/claude-plugins-official
/plugin install frontend-design@claude-plugins-official
```

Verify the current marketplace name and plugin identifier in the official docs before executing, because plugin naming and commands can change.

### 2. Impeccable (optional, recommended for critique)

Official site: https://impeccable.style/

The installation flow documented during research:

```bash
npx impeccable install
```

Then follow the generated setup and initialize the project's design system. Useful workflows include `/audit`, `/critique` and `/polish` where supported by the installed version. Verify actual command names after installation.

### 3. UI/UX Pro Max (optional)

Repository: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill

Consider adding only if the project needs more reference patterns or design-system support. Follow the repository's current installation documentation. Do not assume it is an Anthropic-maintained plugin.

## Recommended workflow

1. Read `DESIGN.md`.
2. Have the agent write a one-page creative brief and confirm the five brand adjectives.
3. Have the agent propose a page-specific art direction before coding.
4. Build one real route, not a fake marketing template.
5. Run `/audit` or the equivalent design critique if available.
6. Render in Playwright at required widths and themes.
7. Fix visual defects based on screenshots.
8. Commit `DESIGN.md` and token changes so the design is durable.

## Skill conflict policy

Use one primary frontend-design skill plus at most one critique tool. Do not stack Unslop, Hallmark, Taste, Impeccable, UI/UX Pro Max, Astryx, Hue, ThinkUI and multiple other skills simultaneously. Overlapping global instructions can conflict and may make the output less coherent.

The authoritative design standard for this project is its own `DESIGN.md`, enforced by the project-specific skill in `.claude/skills/isimm-grades-design-review/SKILL.md`. For shipped behavior, unresolved release gates and visual QA targets, see `../DECISIONS.md` (D6, D7, D11, D12) and `RELEASE_CHECKLIST.md`.
