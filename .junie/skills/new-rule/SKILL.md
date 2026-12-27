---
name: new-rule
description: "Use this skill whenever the user establishes a durable instruction or convention, especially with wording like 'ok new rule' or when correcting a prior implementation. Record the rule in the most relevant project guidance and, when it responds to a concrete breach, repair the offending code in the same task."
license: MIT
---

# New Rule

Turn durable user instructions into guidance that future work will actually reach, and apply them to the code that prompted the instruction.

## Process

1. Identify the rule and any code or prior implementation it corrects.
2. Record it in the narrowest authoritative guidance file that covers its meaning. Use a skill for conditional workflows and `.ai/rules` for path-scoped implementation conventions. Avoid duplicating the rule; add only a concise pointer where agents need to discover it.
3. If the rule responds to a concrete code breach, fix the offending code in the same task. Preserve unrelated work and verify the correction with focused checks where appropriate.
4. If applying the rule depends on an unspecified user decision, ask a focused question before choosing or changing the implementation. State what is already in place and what decision is needed.

