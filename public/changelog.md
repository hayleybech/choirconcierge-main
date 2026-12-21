# 2026-12-21
## Member Targeting
This highly-requested feature adds the ability to limit the visibility of specific items to specific members.

Summary:
- Limit the visibility by Role, Voice Part, Ensemble or specific Users.  
- Newly available for Songs, Events, and Polls.
- Improved for Folders and Mailing Lists.
- Already available for Channels in the early access Discussions module. 

## Experimental: Pitch Pipe Charge-Up
Ever had the app open during rehearsal and accidentally smushed the pitch pipe button and blasted the whole room at full volume at en embarrassing moment? Well no more!

How it works:
- When enabled, adds a delay to pitch pipe to prevent accidental triggering. 
- When you hold the button, you'll see it "charge up" for a moment.
- Launching as an experiment to see how popular it is.  
- Go to the new "Labs" section in your Account Settings and enable it to use it.

## Revamped Riser Stacks
We've made some improvements to the riser stacks, including:
- Drag-and-drop for mouse users.
- Colour-coded voice parts on the riser stacks to easily see distribution of parts.
- Improved layout.
- Search/filter singers list.

---
# 2026-12-09
## Early Access: Discussions
We're adding a new way for choirs to communicate! This is a massive new module, so we're releasing early to some choirs to get some valuable feedback.  

### What's in the Discussions module
- Post a discussion topic (a Thread).
- Reply to a Thread.
- Organise Threads into groups (Channels).
- Assign Channels to specific, people, teams or groups.  
- Create Threads linked to a Song or Event.
- Use Discussions directly from Song and Event pages.

### Features
- Lock a Thread from receiving replies.
- Pin an important Thread to the top of the list.
- Subscribe to a Thread to save it and include in email updates (email updates coming soon).
- Include images via URL in Threads and replies.
- React to Threads and replies.
- Give each Channel a different colour.
- View your Unread Threads.
- Write using Markdown.

## General Improvements
- Major improvements to the layout Event and Song pages to allow more space, especially on tablet devices.

---
# 2026-12-01
## Easier-to-use Tables and Filters
- Redesigned list controls to make searching, filtering, and sorting more consistent across the app.
- Improved responsive layouts and navigation for rosters, attendance, and RSVP lists.
- Added and improved search and sorting options for mailing lists and riser stacks.

## Non-Anonymous Polls
- Poll creators can now choose whether a poll is anonymous. For non-anonymous polls, members can see who voted for each option.
---
# 2026-10-25
## Notifications and Announcements
### Notification settings
- Added notification preferences to Account Settings. 
- Toggle emails for songs, events, documents, polls, and attendance reports.
- Essential communications (Broadcasts) for your organisation and account security emails remain enabled.
### Choir Concierge announcements newsletter
- We've added a newsletter service to keep you informed about new features and updates for Choir Concierge.
- You can manage your newsletter preferences in the new Notifications Settings.
### Other Changes
- Pending songs will now send an email notification when published instead of when they are created.
- Added bulk edit for the Renew Fees feature and simplified the way fees are presented in the Singers table.  
---
# 2026-10-17
## Further Attendance Reporting Tweaks and More!
- Added edit and bulk edit to RSVPs via the RSVP list
- Improved date range selection on Attendance Report page.
- Improved date picker design, including easier month and year selection.
- Added "Late (Deemed Absent)" to the chart on the Attendance Report page, as well as the report emails. 
- Made it easier to close the attendance chart.
- Added a tabbed layout to Organisation Settings for easier navigation. 
- Allow renaming Documents on mobile.
- Update all buttons in the app to improve design consistency
---
# 2026-10-07
## Attendance & Membership Improvements
### Consider historical membership data for attendance reporting
We added membership history tracking in April, in anticipation of adding this feature. Now that we had several months of data, we've used it to make significant improvements to the accuracy of attendance reports:
- Each event on the report now shows attendance only for members who were Active at the time of the event.
- The total for each event counts only those singers, *even if other singers are visible on the report*.
- Singers are included in the report if they were Active for *some* of the events in the given range.
- The attendance rate shown for each singer only counts those events they were Active for.
- Similar changes have been made to the Attendance Summary and Attendance List on each Event.
- By default, the Attendance List will show all singers who were Active at the time of the event. 
- Events prior to April 24, 2026 will use a simplified algorithm that only considers singers whose attendance was clearly recorded (so if a singer was Active but you forgot to record their attendance for some reason, they won't appear at all).

### Attendance Chart
The Attendance Report now includes a chart showing attendance rates over time. You can even use the heights of the bars as a way of seeing your Membership over time. 
### Better reporting for "Late (Deemed Absent)".
Counted separately from "Absent" in many cases now. 
### Added a "Maybe" option for RSVPs
We left this off intentionally, in the misguided belief that we could encourage people to simply commit to a "Yes" or "No". But life isn't that simple, and it can be useful to know *why* someone can't yet commit, in case you're able to help them.
### Added sorting options to Attendance Reports
You can now sort Attendance Reports by Name, Attendance Rate, Voice Part. The Voice Part grouping has been removed, as the filters are more flexible.
### Added Inactive Members
You now have a way of tracking financial members who aren't currently singing. We've also renamed "Archived Members" to "Former Members" to ensure there's no confusion between the two.
### Other
- Added a tabbed interface to the Account Settings page (renamed from Edit Profile).
- Moved the Two-Factor Authentication details directly onto the Account Settings page for quicker access. 

---
# 2026-10-02
## General Improvements
### Calendar Sync Changes
**NOTE: If you're using this feature, you'll need to take action or it will stop working.**

Calendar sync URLs are now unique for each user. This makes it easier to control who sees what. Sharing these new URLs isn't recommended, and doing so means you might miss out on certain events.

To get your new URL, go to the Events page and click the "Sync to Calendar App" button. Then follow your provider's instructions.
### Improve the Create Singer page
- Added the ability to assign a Member Status (eg Active, Prospect, etc.)
- Added the ability to assign a Voice Part and Ensemble
- Made the Onboarding toggle separate, to make it clearer what it does.

### Other
- Added Member Status field to the Edit Membership page. 
- Added the ability to delete an Ensemble from your Organisation (you'll get a confirmation prompt before deleting)
- Fixed some broken colours on some elements
- Added sort and filter options to the Learning Status page (similar to RSVP and Attendance listings for an Event)
- Added the ability for leaders to set a member's Learning Status to any value (previously only the singer could set some options)
- Improved the controls for changing a singer's Learning Status
- Improved the layout of the Changelog (this page you're reading) on mobile.
- Fixed "body required" error when creating a Task Notification template in Onboarding.
- Fixed sheet music not scrolling on desktops.
- Fixed crash when choosing "No RSVP" filter on the RSVP page.
---
# 2026-09-18
## Sitewide Layout Improvements
We've made substantial changes to some of the core aspects of the sites layout, with a specific focus on mobile. We also managed to fix a few minor annoyances along the way!
- New tabbed layouts on mobile for key pages like Singer profiles, Events, and Songs. 
- Improved use of space on many key pages, especially on mobile.
- Improved layout on tablet devices.
- Revamped column layout for the Song Learning Status page (similar to RSVP and Attendance listings for an Event) with sortable columns and bulk selection tools.
- Improved the Add Attachment form.
- Improved filter/sort view on mobile.
- Added quick access to the Kiosk and QR Code features from an Event.
- Tweaked scrolling when viewing riser stacks.
---
# 2026-08-18
## Audio Player 2.0
We've just launched a new version of the audio player! We've added a lot of new and highly-requested features, including:

### Tempo & Pitch Correction
You can now change the key of your learning tracks, and practice at other tempos.

### Pan Control
You can now pan the track to the left or right, which is ideal for tracks where your part is off-centre. When practicing, try moving the pan just a bit and singing along with it, then panning a little bit more. By the end, your part will be almost silent, and you'll be singing confidently with the other parts!

### Jump Back Button
If you find seek bars a bit fiddly especially on mobile, you might prefer to use the new "Jump Back" button. Each press goes back 10 seconds.

These features have been planned for a long time, but required a rewrite of the audio engine to make them possible. We're so excited to have you try them out! Please let us know if you have any ideas for future practice tools.
---
# 2026-03-29
## Attendance Report Emails
Your team (anyone with the "view attendance" permission) will now receive an automated email after Kiosk / QR-Code events, with a quick summary of the attendance for the event.
---
# 2026-03-27
## Bulk Editing
You can now select multiple items in a list and edit them in bulk. This feature is available on larger modules like Songs, Events, etc, and should save you a bunch of time!
---
# 2026-03-24
## Two-Factor Authentication
We've added two-factor authentication to the app! This is a great way to keep your account secure, as it adds an extra layer of protection to your login process. With two-factor authentication, you'll need to provide a second form of identification, such as a code sent to your phone, in addition to your password. This makes it much harder for unauthorized users to gain access to your account.

## Folder/Document Permissions
You can now assign specific view/edit permissions for Folders in the Documents module. This gives you more control over who can access what information. The new permissions system is optional - if you leave the viewer/editor sections blank, permission will be inherited from User Roles (the "View Folder" and "Update Folder" permissions, which apply equally to all folders/documents).
---
# 2026-03-20
## Email Open Tracking
We can now track whether singers have opened your emails! From now on, new messages and broadcasts you send will start tracking when singers open them. These stats are available in the Mail Logs section.

Additionally, notification emails like "Song Uploaded" are now archived in Mail Logs, meaning they can also take advantage of the new open tracking feature!

---
# 2026-03-13
## Polls Module
This is the first new top-level module in a while! You can now create polls and let your members vote on them.

Polls are a great way to collect feedback from your members, whether it's for planning events, gathering opinions on new songs, or simply getting to know your members better.

When creating a poll, you can choose to allow multiple answers per member, or restrict them to one answer per member. You can also set a deadline for the poll, or close it manually.

Singers will receive an email telling them to vote, and they can do so from the Polls module or the new Polls widget on the dashboard.

## RSVP and Attendance improvements
We've made a number of improvements to the detailed RSVP and Attendance pages. We've updated the layout, added filtering and sorting options, and added the ability to customise which columns are visible. This should make it much easier to see who's coming, along with the information that's crucial for your group. 

---
# 2026-03-10
## Ensembles 1.0
Ensembles have been available for a while, but we've just released the first complete version of this feature. 

### Existing functionality
Once you've set up your ensembles (our name for sub-groups or choirs within a multi-choir organisation), you can assign singers to ensembles using the Enrolments section. You can then give them a voice part (if they're in multiple ensembles they're allowed to sing a different part in each). The filtering and sorting options allow you to quickly segment your members by Ensemble.

### New features
You can now assign Songs, Events, Riser Stacks, and more (even Mailing Lists!) to Ensembles. This means that ensembles can work independently or together as needed.

---
# 2026-03-06
## Singer Import
This feature has been in developer preview for some time, but is finally available! You can now import singers from a CSV file. We support exports from Groupanizer and Harmonysite, and you'll get a preview of the import before submitting. This should make it much easier for new choirs to get started.

---
# 2026-03-03
## Individual Attendance
Singers can now view their own attendance history. There's a new widget on the dashboard and singer profiles showing their recent rehearsal attendance, as well as their progress toward RSVPing to upcoming events. Singers can also click through to view the entire attendance records. Management also have the ability to view this information. 

This should make it much easier for singers to keep themselves accountable for their attendance!

---
# 2026-02-05
## Check-ins - QR Code & Kiosk
We've added a QR code check-in feature to the app! This allows members to quickly mark themselves present to an in-person event.
You can re-use the QR code for a recurring event, meaning for rehearsals you can print it out and stick it on the wall. 

There's also a kiosk option, which allows you to check in members using a shared tablet. Log in, go to the event kiosk, then hand the tablet to the member to mark themself as present.

Singers will automatically be marked as present, late, or "late deemed absent" depending on when they check in.

---
# 2025-12-09
## Duplicate button
We've added a duplicate button to many modules, making it easy to quickly clone Songs, Events, etc.

---
# 2025-11-26
## Custom Fields
You can now create custom fields on member profiles! This has been one of our most requested features. We're keen to hear any feedback you have on this new feature.

---
# 2025-11-25
## Improved street addresses
When editing your address in your account details, we've added the ability to select your country. We've also made it possible to input your state if you're outside of Australia.

---
# 2025-11-25
## Links in Emails
We've now added full support for links in the rich text editor. Select the text you want to use as the label, then click the link button to add the URL.

---
# 2025-11-22
## New Changelog!
This replaces a similar feature we used to have before the third-party provider went away. The new changelog is built-in to the app.

---
# 2025-11-05
## Pitch Pipe Improvements
You can now customise the sounds used for the pitch pipe and piano tool! Open the learning view then select an instrument from the dropdown. Your choice will be saved for later. There are also a few secret options just for fun! Check back throughout the year.

Other changes:
- You can now select enharmonic pitches (e.g. F# vs Gb) when editing a Song.
- Improved the layout of the piano tool.
---
# 2025-11-04
## Imperial/Metric Conversions
You can now switch between imperial and metric when viewing or editing singers' heights! Check out this new feature on singer profiles and riser stacks.

---
# 2025-11-03
## Revamped Notification Emails
We've redesigned the emails you receive when songs and events are created or edited! The layout is improved and we've included the most critical information, including the ability to RSVP directly from the email!