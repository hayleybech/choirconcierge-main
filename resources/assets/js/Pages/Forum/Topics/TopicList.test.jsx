import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import AttachedTopicList from './AttachedTopicList';
import TopicList from './TopicList';

vi.mock('../../../hooks/useRoute', () => ({
	default: () => ({ route: (name, params) => `/${name}${params?.singer ? `/${params.singer}` : ''}` }),
}));

describe('Topic lists', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-10-31T13:30:00Z'));
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	test('shows the topic author avatar next to their name in the table layout', () => {
		render(
			<TopicList
				topics={[
					{
						id: 1,
						title: 'Rehearsal plans',
						created_at: '2026-10-28T12:00:00Z',
						author_name: 'Alex Singer',
						author_membership_id: 10,
						author_avatar_url: '/alex.jpg',
						replies_count: 0,
						reactions: [],
					},
				]}
			/>
		);

		const authorName = screen.getByText(/Alex Singer/);

		expect(
			authorName
				.closest('div')
				.querySelector('img')
				?.getAttribute('src')
		).toBe('/alex.jpg');
		expect(authorName.closest('a')?.getAttribute('href')).toBe('/singers.show/10');
	});

	test('shows an attached event start-date tag on the event title line', () => {
		render(
			<TopicList
				topics={[
					{
						id: 1,
						title: 'Concert discussion',
						created_at: '2026-10-28T12:00:00Z',
						attachable: {
							id: 2,
							type: 'event',
							title: 'Winter Concert',
							start_date: '2026-10-28T12:00:00Z',
						},
						reactions: [],
					},
				]}
			/>
		);

		const eventTitle = screen.getByText('Winter Concert');
		const startDate = screen.getByText(/Oct 2026/);

		expect(eventTitle.parentElement.parentElement).toBe(startDate.parentElement);
	});

	test('shows thread details and reactions in the thread column', () => {
		render(
			<TopicList
				channels={[
					{ id: 1, title: 'Rehearsal & Performance' },
					{ id: 2, title: 'Music & Repertoire' },
				]}
				topics={[
					{
						id: 1,
						title: 'Rehearsal plans',
						created_at: '2026-10-28T12:00:00Z',
						author_name: 'Alex Singer',
						author_membership_id: 10,
						author_avatar_url: '/alex.jpg',
						body_html: '<p>One line body preview</p>',
						category_id: 2,
						category_title: 'Music & Repertoire',
						is_pinned: true,
						is_unread: true,
						replies_count: 1,
						latest_reply: {
							author_name: 'Jamie Singer',
							author_membership_id: 12,
							author_avatar_url: '/jamie.jpg',
							created_at: '2026-10-29T13:30:00Z',
						},
						reactions: [{ emoji: '👍', count: 2, reactors: [] }],
					},
				]}
			/>
		);

		const author = screen.getByText('Alex Singer');
		const activityAuthor = screen.getByText('Jamie Singer');
		const threadTitle = screen.getByRole('link', { name: 'Rehearsal plans' });
		const createdAt = screen.getByText('3 days ago');
		const latestReplyAt = screen.getByText('2 days ago');
		const bodyPreview = screen.getByText('One line body preview');
		const reaction = screen.getByLabelText('👍 reaction, 2');
		const reactions = screen.getByLabelText('Reactions');
		const pinnedIcon = screen.getByRole('img', { name: 'Pinned thread' });
		const unreadDot = screen.getByRole('img', { name: 'Unread thread' });
		const channelName = screen.getByText('Music & Repertoire');
		const channelLink = channelName.closest('a');

		expect(screen.getByRole('columnheader', { name: 'Thread' })).toBeTruthy();
		expect(screen.queryByRole('columnheader', { name: 'Channel' })).toBeNull();
		expect(screen.getByRole('columnheader', { name: 'Date created' })).toBeTruthy();
		expect(screen.getByRole('columnheader', { name: 'Activity' })).toBeTruthy();
		expect(screen.queryByRole('columnheader', { name: 'Reactions' })).toBeNull();
		expect(author.compareDocumentPosition(threadTitle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(author.closest('a')?.getAttribute('href')).toBe('/singers.show/10');
		expect(activityAuthor.closest('a')?.getAttribute('href')).toBe('/singers.show/12');
		expect(threadTitle.className).toContain('font-semibold');
		expect(threadTitle.className).toContain('text-purple-700');
		expect(pinnedIcon.compareDocumentPosition(author) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(pinnedIcon.compareDocumentPosition(threadTitle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(unreadDot.compareDocumentPosition(threadTitle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(unreadDot.parentElement).toBe(threadTitle.parentElement);
		expect(threadTitle.closest('td').contains(bodyPreview)).toBe(true);
		expect(bodyPreview.parentElement.className).toContain('[&>*:first-child]:line-clamp-2');
		expect(bodyPreview.parentElement.className).toContain('[&>*:first-child]:whitespace-normal');
		expect(bodyPreview.parentElement.className).toContain('[&>*:not(:first-child)]:hidden');
		expect(threadTitle.closest('td').contains(createdAt)).toBe(false);
		expect(createdAt.getAttribute('datetime')).toBe('2026-10-28T12:00:00Z');
		expect(createdAt.getAttribute('title')).toBeNull();
		expect(activityAuthor.compareDocumentPosition(latestReplyAt) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(
			activityAuthor
				.closest('td')
				.querySelector('img')
				?.getAttribute('src')
		).toBe('/jamie.jpg');
		expect(latestReplyAt.getAttribute('datetime')).toBe('2026-10-29T13:30:00Z');
		expect(latestReplyAt.getAttribute('title')).toBeNull();
		[createdAt, latestReplyAt].forEach(timestamp => {
			const tooltipTrigger = timestamp.closest('button').parentElement;

			fireEvent.mouseEnter(tooltipTrigger);

			const tooltip = screen.getByRole('tooltip');

			expect(tooltip.textContent).toContain('2026');
			expect(tooltip.textContent).toMatch(/\d{1,2}:\d{2}/);
			fireEvent.mouseLeave(tooltipTrigger);
		});
		expect(threadTitle.closest('td').contains(reactions)).toBe(true);
		expect(reaction.className).toContain('text-xs');
		expect(threadTitle.closest('tr').className).not.toContain('bg-purple-50');
		expect(screen.getByRole('img', { name: 'Unread thread' })).toBeTruthy();
		expect(author.closest('td')).toBe(channelName.closest('td'));
		expect(author.compareDocumentPosition(channelName) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(channelLink.previousElementSibling.getAttribute('aria-hidden')).toBe('true');
		expect(channelLink.previousElementSibling.querySelector('.fa-chevron-right')).toBeTruthy();
		expect(screen.queryByText('>')).toBeNull();
	});

	test('shows attached item details without linking to the item', () => {
		render(
			<TopicList
				topics={[
					{
						id: 1,
						title: 'Concert discussion',
						created_at: '2026-10-28T12:00:00Z',
						replies_count: 0,
						reactions: [],
						attachable: { id: 31, type: 'event', title: 'Winter Concert' },
					},
				]}
			/>
		);

		const attachableTitle = screen.getByText('Winter Concert');

		expect(attachableTitle.closest('a')).toBeNull();
		expect(screen.getByRole('img', { name: 'Event' })).toBeTruthy();
	});

	test('hides attached item details when displaying discussions for that item', () => {
		render(
			<TopicList
				showAttachable={false}
				topics={[
					{
						id: 1,
						title: 'Concert discussion',
						created_at: '2026-10-28T12:00:00Z',
						replies_count: 0,
						reactions: [],
						attachable: { id: 31, type: 'event', title: 'Winter Concert' },
					},
				]}
			/>
		);

		expect(screen.getByRole('link', { name: 'Concert discussion' })).toBeTruthy();
		expect(screen.queryByText('Winter Concert')).toBeNull();
		expect(screen.queryByRole('img', { name: 'Event' })).toBeNull();
	});

	test('renders embedded discussions without table headings or activity and places metadata below the body', () => {
		render(
			<AttachedTopicList
				topics={[
					{
						id: 2,
						title: 'Concert plans',
						created_at: '2026-10-28T12:00:00Z',
						author_name: 'Alex Singer',
						body_html: '<p>We should discuss the concert programme.</p>',
						replies_count: 2,
						latest_reply: { author_name: 'Jamie Singer', created_at: '2026-10-29T12:00:00Z' },
						reactions: [],
					},
				]}
			/>
		);

		const body = screen.getByText('We should discuss the concert programme.');
		const replyCount = screen.getByText('2 replies');
		const createdDate = screen.getByText('Posted 3 days ago');

		expect(screen.queryByRole('columnheader')).toBeNull();
		expect(screen.queryByText('Jamie Singer')).toBeNull();
		expect(body.compareDocumentPosition(replyCount) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(body.compareDocumentPosition(createdDate) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	test('offers show more only when an embedded discussion body overflows its preview', async () => {
		render(
			<AttachedTopicList
				topics={[
					{
						id: 3,
						title: 'Long post',
						created_at: '2026-10-28T12:00:00Z',
						body_html: '<p>A long discussion message.</p>',
						reactions: [],
					},
				]}
			/>
		);

		const body = screen.getByText('A long discussion message.');
		Object.defineProperty(body, 'scrollHeight', { configurable: true, value: 64 });
		Object.defineProperty(body, 'clientHeight', { configurable: true, value: 32 });
		fireEvent(window, new Event('resize'));

		const showMore = await screen.findByRole('button', { name: 'Show more' });
		fireEvent.click(showMore);
		expect(screen.getByRole('button', { name: 'Show less' })).toBeTruthy();
	});

	test('does not offer show more when an embedded discussion body fits its preview', async () => {
		render(
			<AttachedTopicList
				topics={[
					{
						id: 4,
						title: 'Short post',
						created_at: '2026-10-28T12:00:00Z',
						body_html: '<p>A short message.</p>',
						reactions: [],
					},
				]}
			/>
		);

		const body = screen.getByText('A short message.');
		Object.defineProperty(body, 'scrollHeight', { configurable: true, value: 32 });
		Object.defineProperty(body, 'clientHeight', { configurable: true, value: 32 });
		fireEvent(window, new Event('resize'));

		expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
	});

	test('groups the table rows under their channel headings', () => {
		const topics = [
			{
				id: 1,
				title: 'Music plans',
				created_at: '2026-10-28T12:00:00Z',
				category_id: 2,
				is_unread: true,
				reactions: [],
			},
		];

		render(
			<TopicList
				groupByCategory
				showCategories={false}
				channels={[{ id: 2, title: 'Music & Repertoire', topics_count: 7 }]}
				topics={topics}
			/>
		);

		const channelHeading = screen.getByText('Music & Repertoire').closest('td');
		const topicTitle = screen.getByRole('link', { name: 'Music plans' });

		expect(channelHeading.getAttribute('colspan')).toBe('4');
		expect(
			channelHeading.closest('tr').compareDocumentPosition(topicTitle.closest('tr')) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(screen.queryByRole('link', { name: /Music & Repertoire/ })).not.toBeNull();
	});

	test('omits the channel name from topic rows when viewing a single channel', () => {
		render(
			<TopicList
				showCategories={false}
				topics={[
					{
						id: 1,
						title: 'Music plans',
						created_at: '2026-10-28T12:00:00Z',
						category_id: 2,
						category_title: 'Music & Repertoire',
						reactions: [],
					},
				]}
			/>
		);

		expect(screen.queryByText('Music & Repertoire')).toBeNull();
		expect(screen.getByRole('link', { name: 'Music plans' })).toBeTruthy();
	});

	test('uses regular purple text for read thread titles', () => {
		render(
			<TopicList
				topics={[
					{
						id: 1,
						title: 'Already read',
						created_at: '2026-10-28T12:00:00Z',
						is_unread: false,
						reactions: [],
					},
				]}
			/>
		);

		const threadTitle = screen.getByRole('link', { name: 'Already read' });

		expect(threadTitle.className).toContain('font-normal');
		expect(threadTitle.className).not.toContain('font-semibold');
		expect(threadTitle.className).toContain('text-purple-700');
		expect(threadTitle.closest('tr').className).toContain('bg-gray-100');
	});
});
