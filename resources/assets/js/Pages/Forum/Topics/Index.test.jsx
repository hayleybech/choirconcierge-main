import React from 'react';
import { render, screen, within } from '@testing-library/react';
import Index from './Index';

vi.mock('../../../hooks/useRoute', () => ({
	default: () => ({
		route: (name, params) =>
			`/${name}${params?.forum_category ? `/${params.forum_category}` : ''}${
				params?.singer ? `/${params.singer}` : ''
			}${params?.filter ? `?filter=${params.filter}` : ''}`,
	}),
}));
vi.mock('../../../components/AppHead', () => ({ default: () => null }));
vi.mock('../ForumPageLayout', () => ({
	default: ({ actions = [], children }) => (
		<div>
			{actions.map(action =>
				action.url ? (
					<a key={action.label} href={action.url}>
						{action.label}
					</a>
				) : (
					<button key={action.label} onClick={action.onClick}>
						{action.label}
					</button>
				)
			)}
			{typeof children === 'function' ? children({}) : children}
		</div>
	),
}));
vi.mock('./TopicList', () => ({ default: () => null }));

describe('Forum topics index', () => {
	test('shows channel overview and member details before the existing channel sidebar content', () => {
		render(
			<Index
				category={{
					id: 8,
					title: 'Announcements',
					is_choir_wide: false,
					ensembles: [{ id: 2, name: 'Sopranos' }],
					members: [{ id: 10, name: 'Alex Singer', avatar_url: '/alex.jpg' }],
				}}
				topicCategories={[]}
				topics={[]}
				canCreateTopic={false}
			/>
		);

		const overview = screen.getByRole('region', { name: 'Channel overview' });
		const pinnedThreads = screen.getByRole('region', { name: 'Latest pinned thread' });
		const members = screen.getByRole('region', { name: 'Channel members' });

		expect(overview.compareDocumentPosition(pinnedThreads) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(within(overview).getByText('Sopranos')).toBeTruthy();
		expect(within(members).getByRole('link', { name: 'Alex Singer' })).toBeTruthy();
	});

	test('offers channel managers edit and delete actions on a channel page', () => {
		render(<Index category={{ id: 8, title: 'Announcements' }} canManageCategories />);

		expect(screen.getByRole('link', { name: 'Edit channel' }).getAttribute('href')).toBe(
			'/forum.categories.edit/8'
		);
		expect(screen.getByRole('button', { name: 'Delete channel' })).toBeTruthy();
	});
	test('links thread creation to its channel or channel selection', () => {
		const { rerender } = render(<Index category={{ id: 8, title: 'Announcements' }} canCreateTopic />);

		expect(screen.getByRole('link', { name: 'Start a thread' }).getAttribute('href')).toBe(
			'/forum.categories.topics.create/8'
		);

		rerender(<Index category={null} topicCategories={[{ id: 2, title: 'Rehearsals' }]} canCreateTopic />);

		expect(screen.getByRole('link', { name: 'Choose a channel' }).getAttribute('href')).toBe(
			'/forum.categories.index'
		);
	});

	test('shows the latest pinned thread with author, channel, and a short content preview', () => {
		render(
			<Index
				category={null}
				topicCategories={[{ id: 1, title: 'Announcements', topics_count: 1 }]}
				topics={[
					{
						id: 1,
						title: 'Welcome to the forum',
						created_at: '2026-10-28T12:00:00Z',
						author_name: 'Alex Singer',
						author_membership_id: 10,
						author_avatar_url: '/alex.jpg',
						body_html: '<p>Here are the first few lines of this thread.</p>',
						category_id: 1,
						category_title: 'Announcements',
						is_pinned: true,
					},
				]}
				canCreateTopic={false}
			/>
		);

		const latestPinnedThread = screen.getByRole('region', { name: 'Latest pinned thread' });
		const author = screen.getByText('Alex Singer');
		const channel = within(latestPinnedThread).getByText('Announcements');
		const channelLink = channel.closest('a');
		const threadTitle = within(latestPinnedThread).getByRole('link', { name: 'Welcome to the forum' });
		const bodyPreview = screen.getByText('Here are the first few lines of this thread.');

		expect(latestPinnedThread.querySelector('img[src="/alex.jpg"]')).toBeTruthy();
		expect(author.closest('a')?.getAttribute('href')).toBe('/singers.show/10');
		expect(threadTitle.className).toContain('text-purple-700');
		expect(threadTitle.className).toContain('font-normal');
		expect(author.parentElement).toBe(channelLink.parentElement);
		expect(channelLink.previousElementSibling.getAttribute('aria-hidden')).toBe('true');
		expect(channelLink.previousElementSibling.querySelector('.fa-chevron-right')).toBeTruthy();
		expect(bodyPreview.parentElement.className).toContain('line-clamp-3');
	});

	test('shows channel counts without dividers and does not render the old thread filter links', () => {
		render(
			<Index
				category={null}
				topicCategories={[
					{ id: 1, title: 'Announcements', topics_count: 4 },
					{ id: 2, title: 'Rehearsals', topics_count: 1 },
				]}
				topics={[]}
				canCreateTopic={false}
				filter="unread"
			/>
		);

		const channelsCard = screen.getByText('Channels').closest('section');
		const channelList = channelsCard.querySelector('ul');

		expect(screen.getByText('4 threads')).toBeTruthy();
		expect(screen.getByText('1 thread')).toBeTruthy();
		expect(channelList.className).not.toContain('divide-y');
		expect(screen.queryByRole('navigation', { name: 'Thread filters' })).toBeNull();
		expect(screen.queryByRole('link', { name: 'Unread' })).toBeNull();
	});
});
