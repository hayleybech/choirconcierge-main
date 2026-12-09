# 02: Topics, replies, and moderation

**What to build:** Members can start and participate in accessible discussions using safe Markdown. Authors manage their own content; channel moderators may delete other members’ topics and replies in assigned channels but may not edit them. Admins and super admins may moderate any channel.

**Blocked by:** 01: Tenant-scoped categories.

**Status:** ready-for-agent

- [ ] Active members can create topics and replies only in categories they can access; topics and replies inherit category visibility.
- [ ] Topics and replies support safely rendered Markdown.
- [ ] Replies can target a topic or a direct reply, but cannot exceed one nested reply level.
- [ ] Authors can edit or remove their own topics and replies; channel moderators can delete others’ topics and replies and restore removed content only in assigned channels, but cannot edit another member’s content. Admins and super admins can perform moderation on any channel.
- [ ] Authorized moderators can lock and pin topics; locked topics reject new replies while remaining readable.
- [ ] Thread views and feature coverage verify access boundaries, ownership, moderation, locking, and reply depth.