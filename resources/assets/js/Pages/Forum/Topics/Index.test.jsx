import React from 'react';
import { render, screen, within } from '@testing-library/react';
import Index from './Index';

vi.mock('../../../hooks/useRoute', () => ({
	default: () => ({
		route: (name, params) =>
			`/${name}${params?.forum_category ? `/${params.forum_category}` : ''}${
				params?.forum_topic ? `/${params.forum_topic}` : ''
			}${params?.singer ? `/${params.singer}` : ''}${params?.filter ? `?filter=${params.filter}` : ''}`,
	}),
}));
vi.mock('../../../components/AppHead', () => ({ default: () => null }));
vi.mock('react-responsive', () => ({ useMediaQuery: () => true }));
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
vi.mock('./TopicListMobile', () => ({ default: () => null }));

describe('Forum topics index', () => {
	test('shows channel overview and member details before the existing channel sidebar content', () => {
		render(
			<Index
				category={{
					id: 8,
					title: 'Announcements',
					description: 'News and announcements for members.',
					is_choir_wide: false,
					ensembles: [{ id: 2, name: 'Sopranos' }],
					available_filters: [{ id: 'ensemble-2', label: 'Ensemble: Sopranos' }],
					members: [{ id: 10, name: 'Alex Singer', avatar_url: '/alex.jpg' }],
				}}
				topicCategories={[]}
				topics={[]}
				canCreateTopic={false}
			/>
		);

		const overview = screen.getByRole('region', { name: 'Channel overview' });
		const members = screen.getByRole('region', { name: 'Channel members' });

		expect(within(overview).getByText('News and announcements for members.')).toBeTruthy();
		expect(within(overview).getByText('Ensemble: Sopranos')).toBeTruthy();
		expect(within(members).getByRole('link', { name: 'Alex Singer' })).toBeTruthy();
	});

	test('offers channel managers edit and delete actions on a channel page', () => {
		render(<Index category={{ id: 8, title: 'Announcements' }} canManageCategories />);

		expect(screen.getByRole('link', { name: 'Edit channel' }).getAttribute('href')).toBe(
			'/forum.categories.edit/8'
		);
		expect(screen.getAllByRole('link', { name: 'Edit' }).map(link => link.getAttribute('href'))).toEqual([
			'/forum.categories.edit/8',
			'/forum.categories.edit/8?tab=members',
		]);
		expect(screen.getByRole('button', { name: 'Delete channel' })).toBeTruthy();
	});
	test('links thread creation to its channel or the channel-agnostic create page', () => {
		const { rerender } = render(<Index category={{ id: 8, title: 'Announcements' }} canCreateTopic />);

		expect(screen.getByRole('link', { name: 'Start a thread' }).getAttribute('href')).toBe(
			'/forum.categories.topics.create/8'
		);

		rerender(<Index category={null} topicCategories={[{ id: 2, title: 'Rehearsals' }]} canCreateTopic />);

		expect(screen.getByRole('link', { name: 'Create a Thread' }).getAttribute('href')).toBe('/forum.topics.create');
	});

	test('shows the latest pinned post before channels on latest and by-channel views only', () => {
		const latestPinnedTopic = {
			id: 1,
			title: 'Welcome to the forum',
			category_id: 1,
			category_title: 'Announcements',
			category_colour: 'blue',
			author_name: 'Alex Singer',
		};
		const { rerender } = render(
			<Index
				category={null}
				view="latest"
				latestPinnedTopic={latestPinnedTopic}
				topicCategories={[{ id: 1, title: 'Announcements', topics_count: 1 }]}
				topics={[]}
				canCreateTopic={false}
			/>
		);

		const pinnedPost = screen.getByRole('region', { name: 'Pinned post' });
		const channels = screen.getByRole('region', { name: 'Channels' });
		expect(
			within(pinnedPost)
				.getByRole('link', { name: 'Welcome to the forum' })
				.getAttribute('href')
		).toBe('/forum.topics.show/1');
		expect(within(pinnedPost).getByRole('link', { name: 'Announcements' })).toBeTruthy();
		expect(pinnedPost.compareDocumentPosition(channels) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

		rerender(
			<Index
				category={null}
				view="channels"
				latestPinnedTopic={latestPinnedTopic}
				topicCategories={[{ id: 1, title: 'Announcements', topics_count: 1 }]}
				topics={[]}
				canCreateTopic={false}
			/>
		);
		expect(screen.getByRole('region', { name: 'Pinned post' })).toBeTruthy();

		rerender(
			<Index
				category={null}
				view="following"
				latestPinnedTopic={latestPinnedTopic}
				topicCategories={[{ id: 1, title: 'Announcements', topics_count: 1 }]}
				topics={[]}
				canCreateTopic={false}
			/>
		);
		expect(screen.queryByRole('region', { name: 'Pinned post' })).toBeNull();

		rerender(
			<Index
				category={{ id: 1, title: 'Announcements' }}
				view="latest"
				latestPinnedTopic={latestPinnedTopic}
				topicCategories={[]}
				topics={[]}
				canCreateTopic={false}
			/>
		);
		expect(screen.queryByRole('region', { name: 'Pinned post' })).toBeNull();
	});

	test('shows channel counts without dividers and does not render the old thread filter links', () => {
		render(
			<Index
				category={null}
				topicCategories={[
					{
						id: 1,
						title: 'Announcements',
						description: 'News for everyone in the choir.',
						topics_count: 4,
					},
					{ id: 2, title: 'Rehearsals', topics_count: 1 },
				]}
				topics={[]}
				canCreateTopic={false}
				filter="unread"
			/>
		);

		const channelsCard = screen.getByRole('region', { name: 'Channels' });

		expect(within(channelsCard).getByText('News for everyone in the choir.')).toBeTruthy();
		expect(screen.getByText('4 threads')).toBeTruthy();
		expect(screen.getByText('1 thread')).toBeTruthy();
		expect(screen.queryByRole('navigation', { name: 'Thread filters' })).toBeNull();
		expect(screen.queryByRole('link', { name: 'Unread' })).toBeNull();
	});
});
