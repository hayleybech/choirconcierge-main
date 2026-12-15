import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import AttachedTopicList from './AttachedTopicList';
import TopicListMobile from './TopicListMobile';

vi.mock('@inertiajs/react', () => ({
	Link: ({ children, href, ...props }) => (
		<a href={href} {...props}>
			{children}
		</a>
	),
}));
vi.mock('../../../hooks/useRoute', () => ({
	default: () => ({
		route: (name, params) => `/${name}/${params?.forum_topic ?? params?.forum_category ?? params?.singer ?? ''}`,
	}),
}));
vi.mock('../../../components/Prose', () => ({ default: ({ content }) => <div>{content}</div> }));
vi.mock('./ReactionSummary', () => ({ default: () => <div aria-label="Reactions" /> }));

describe('Topic lists on mobile', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-10-31T13:30:00Z'));
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('shows the create-thread action in an empty topic list', () => {
		render(
			<TopicListMobile
				topics={[]}
				emptyHref="/forum.categories.topics.create/8"
				emptyActionLabel="Start a thread"
				emptyActionIcon="plus"
			/>
		);

		expect(screen.getByRole('link', { name: 'Start a thread' }).getAttribute('href')).toBe(
			'/forum.categories.topics.create/8'
		);
	});

	it('shows thread status, reply count, and a full date and time tooltip', () => {
		render(
			<TopicListMobile
				topics={[
					{
						id: 1,
						title: 'Rehearsal plans',
						created_at: '2026-10-28T12:00:00Z',
						author_name: 'Alex Singer',
						is_unread: true,
						replies_count: '1',
						reactions: [],
						latest_reply: {
							author_name: 'Jamie Singer',
							author_membership_id: 12,
							created_at: '2026-10-29T13:30:00Z',
						},
					},
				]}
			/>
		);

		expect(screen.getByRole('link', { name: /Rehearsal plans/ }).getAttribute('href')).toBe('/forum.topics.show/1');
		expect(screen.getByRole('img', { name: 'Unread thread' })).toBeTruthy();
		expect(screen.getByText('1 reply')).toBeTruthy();

		const timestamp = document.querySelector('time');
		const tooltipTrigger = timestamp.closest('button').parentElement;

		expect(timestamp.getAttribute('datetime')).toBe('2026-10-28T12:00:00Z');
		expect(timestamp.getAttribute('title')).toBeNull();

		fireEvent.mouseEnter(tooltipTrigger);

		const tooltip = screen.getByRole('tooltip');

		expect(tooltip.textContent).toContain('2026');
		expect(tooltip.textContent).toMatch(/\d{1,2}:\d{2}/);
	});

	it('groups thread rows under their channel when channel grouping is active', () => {
		render(
			<TopicListMobile
				channels={[{ id: 2, title: 'Music & Repertoire', topics_count: 1 }]}
				groupByCategory
				showCategories={false}
				topics={[
					{
						id: 1,
						title: 'Rehearsal plans',
						created_at: '2026-10-28T12:00:00Z',
						category_id: 2,
						replies_count: 0,
						reactions: [],
					},
				]}
			/>
		);

		expect(screen.getByRole('link', { name: /Music & Repertoire/ })).toBeTruthy();
		expect(screen.getByRole('link', { name: /Rehearsal plans/ })).toBeTruthy();
	});

	it('shows attached item details outside the thread link', () => {
		render(
			<TopicListMobile
				topics={[
					{
						id: 1,
						title: 'Song discussion',
						created_at: '2026-10-28T12:00:00Z',
						replies_count: 0,
						reactions: [],
						attachable: { id: 9, type: 'song', title: 'Autumn Leaves' },
					},
				]}
			/>
		);

		const attachableTitle = screen.getByText('Autumn Leaves');

		expect(attachableTitle.closest('a')).toBeNull();
		expect(screen.getByRole('img', { name: 'Song' })).toBeTruthy();
	});

	it('shows an attached event start-date tag on the event title line', () => {
		render(
			<TopicListMobile
				topics={[
					{
						id: 1,
						title: 'Concert discussion',
						created_at: '2026-10-28T12:00:00Z',
						replies_count: 0,
						reactions: [],
						attachable: {
							id: 2,
							type: 'event',
							title: 'Winter Concert',
							start_date: '2026-10-28T12:00:00Z',
						},
					},
				]}
			/>
		);

		const eventTitle = screen.getByText('Winter Concert');
		const startDate = screen.getByText(/Oct.*2026/i);

		expect(eventTitle.parentElement.parentElement).toBe(startDate.parentElement);
	});

	it('hides attached item details when displaying discussions for that item', () => {
		render(
			<TopicListMobile
				showAttachable={false}
				topics={[
					{
						id: 1,
						title: 'Song discussion',
						created_at: '2026-10-28T12:00:00Z',
						replies_count: 0,
						reactions: [],
						attachable: { id: 9, type: 'song', title: 'Autumn Leaves' },
					},
				]}
			/>
		);

		expect(screen.getByRole('link', { name: /Song discussion/ })).toBeTruthy();
		expect(screen.queryByText('Autumn Leaves')).toBeNull();
		expect(screen.queryByRole('img', { name: 'Song' })).toBeNull();
	});

	it('uses singular reply wording for one embedded discussion reply', () => {
		render(
			<AttachedTopicList
				topics={[
					{
						id: 2,
						title: 'Song discussion',
						created_at: '2026-10-28T12:00:00Z',
						replies_count: '1',
						reactions: [],
					},
				]}
			/>
		);

		expect(screen.getByText('1 reply')).toBeTruthy();
	});

	it('keeps the show more control outside the discussion link', async () => {
		render(
			<AttachedTopicList
				topics={[
					{
						id: 2,
						title: 'Song discussion',
						body_html: 'A long discussion message.',
						created_at: '2026-10-28T12:00:00Z',
						replies_count: 0,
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
		expect(showMore.closest('a')).toBeNull();
	});
});
