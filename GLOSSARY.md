# Glossary

## Account-wide Email Preference

A user's saved choice for an email category. It belongs to the user account and applies across all of that user's choir memberships.

## Active Member

A membership whose status is `Members` (`SingerStatus::MEMBERS`). Prospects, inactive members, and former members are not active members.

## All Users

Every non-deleted user account, whether or not it has an active choir membership.

## Announcement Audience

The single cross-tenant recipient group selected for a central announcement: All users, All active members, Choir admins, Music Team, Events Team, or Membership Team. A user matching through multiple memberships receives one copy.

## Communication Category

A classification that determines which account-wide email preference applies to a message. The categories are Communications, Songs, Events, Documents, System & Security, Product Updates, Promotions & Offers, and Community & Content.

## Forum Category

A tenant-owned forum section visible to all active members or restricted to members of one or more selected ensembles.

## Mandatory Email Category

A category that is always enabled and cannot be opted out of: Communications or System & Security. Its disabled preference control communicates that the category exists; it is not an opt-out.

## Product Announcement

A centrally composed email sent by a super-admin to one selected announcement audience and assigned one communication category.

## Category Unsubscribe Link

A no-login link in an optional-category email that immediately disables that category for the recipient's account. It does not unsubscribe the recipient from other categories.

## Visual Regression Gallery

This context covers repeatable visual checks of Choir Concierge's user-facing screens and the gallery used to inspect their captures.

### Language

**Page template**:
A distinct user-facing screen shared by one or more concrete URLs. Coverage is counted by screen type, not by every record-specific URL.

**Screenshot case**:
One planned rendering of a page template for a chosen state, role, and viewport.

**Viewport profile**:
A named set of viewport dimensions, such as desktop, tablet, or mobile, used consistently for captures.

**Baseline**:
An approved Argos screenshot build used as the reference for visual comparison.

**Visual regression**:
An unintended visual difference detected by Argos between a pull-request capture and its reference build.

**Screenshot gallery**:
A local/testing-only collection for browsing the most recent catalog captures.
