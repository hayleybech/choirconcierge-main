---
name: feature-flags
description: Use when introducing, changing, or managing feature flags in this Laravel application.
license: MIT
---

# Feature Flags

## Scope

- If a feature-flag request does not specify its scope, ask whether it should be tenant-scoped, user-scoped, or another scope before implementing it. Do not guess or silently choose a scope.
- If the requested scope is explicit, proceed with it without asking again.

## Implementation

- Use Laravel Pennant for feature flags.
- Keep feature-flag definitions and values out of environment files and frontend environment variables.
- Follow the installed Pennant version and existing application patterns when defining flags, resolving their scopes, and sharing their state with the frontend.
- When the user says “add it to labs,” add a user-facing opt-in control and description to the Account Settings Labs tab, with visibility based on the user's access to active labs.