import React from 'react';
import { router } from '@inertiajs/react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, vi } from 'vitest';
import { useMediaQuery } from 'react-responsive';
import Show from './Show';

vi.mock('react-responsive', () => ({
	useMediaQuery: vi.fn(),
}));

vi.mock('@inertiajs/react', () => ({
	Link: ({ children, ...props }) => <a {...props}>{children}</a>,
	router: { delete: vi.fn(), post: vi.fn(), put: vi.fn() },
	useForm: () => ({
		data: { title: '', body: '' },
		setData: vi.fn(),
		put: vi.fn(),
		post: vi.fn(),
		processing: false,
		errors: {},
	}),
}));

vi.mock('../../../Layouts/TenantLayout', () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock('../../../components/AppHead', () => ({ default: () => null }));
vi.mock('../../../components/Badge', () => ({ default: ({ children }) => <span>{children}</span> }));
vi.mock('../../../components/Icon', () => ({
	default: ({ icon, type, className }) => (
		<i className={`fa-${icon} ${className ?? ''}`} data-icon={icon} data-icon-type={type} />
	),
}));
vi.mock('../../../components/Prose', () => ({
	default: ({ content, className }) => <div className={className} dangerouslySetInnerHTML={{ __html: content }} />,
}));
vi.mock('../../../components/inputs/RichTextInput', () => ({
	default: ({ mentionableSingers = [], ariaLabel, id }) => (
		<div
			data-testid="rich-text-input"
			data-mentionable-singers={mentionableSingers.map(singer => singer.id).join(',')}
			id={id}
			role="textbox"
			aria-label={ariaLabel}
		/>
	),
}));
vi.mock('../../../components/inputs/ButtonV2', () => ({
	default: React.forwardRef(({ children, intent, weight, ...props }, ref) => (
		<button ref={ref} data-intent={intent} data-weight={weight} data-size={props.size} {...props}>
			{children}
		</button>
	)),
}));
vi.mock('../../../components/PageTopBar', () => ({
	__esModule: true,
	default: ({ children }) => <div>{children}</div>,
	PageActionsMenu: ({ children }) => <div>{children}</div>,
	PageTopNavigation: ({ children }) => <div>{children}</div>,
}));
vi.mock('../../../components/ActionMenu/ActionMenuItem', () => ({
	default: ({ children, url, onClick, ...props }) =>
		url ? (
			<a href={url}>{children}</a>
		) : (
			<button {...props} onClick={onClick}>
				{children}
			</button>
		),
}));
vi.mock('../../../components/PageHeader/PageHeader', () => ({
	PageHeader: ({ children }) => <header data-testid="thread-page-header">{children}</header>,
	PageHeaderActions: ({ children }) => <div data-testid="thread-header-actions">{children}</div>,
	PageHeaderBreadcrumbs: () => null,
	PageHeaderContent: ({ children }) => <div data-testid="thread-header-content">{children}</div>,
	PageHeaderMeta: ({ children }) => <div data-testid="thread-metadata">{children}</div>,
	PageMetaSeparator: () => <span aria-hidden="true" />,
	PageHeaderTitleRow: ({ children }) => <div className="flex w-full min-w-0 items-center gap-4">{children}</div>,
	PageHeaderTitle: ({ children }) => <h2>{children}</h2>,
}));
vi.mock('../../../hooks/useRoute', () => ({
	default: () => ({
		route: (name, params) =>
			`/${name}${params?.forum_topic ? `/${params.forum_topic}` : ''}${
				params?.forum_category ? `/${params.forum_category}` : ''
			}${params?.forum_topic_follow ? `/${params.forum_topic_follow}` : ''}${
				params?.forum_reply ? `/${params.forum_reply}` : ''
			}${params?.reaction ? `/${params.reaction}` : ''}${params?.singer ? `/${params.singer}` : ''}${
				params?.event ? `/${params.event}` : ''
			}${params?.song ? `/${params.song}` : ''}`,
	}),
}));
vi.mock('../ChannelName', () => ({ default: ({ name }) => <span>#{name}</span> }));
vi.mock('./ReactionSummary', () => ({
	default: () => <div data-testid="reaction-summary" />,
	reactionButtonClassName: 'reaction-button',
}));

const createProps = overrides => ({
	category: { id: 8, title: 'Announcements' },
	topic: {
		id: 5,
		title: 'Pinned thread',
		body: 'Thread body copy',
		body_html: '<p>Thread body copy</p>',
		created_at: '2026-10-28T12:00:00Z',
		author_name: 'Thread author',
		author_membership_id: 10,
		author_avatar_url: '/author.jpg',
		is_pinned: true,
		is_locked: false,
		is_deleted: false,
		is_following: false,
		follow_id: null,
		can_edit: true,
		reactions: [],
	},
	replies: [
		{
			id: 21,
			parent_id: null,
			author_name: 'Reply author',
			author_membership_id: 12,
			created_at: '2026-10-28T12:00:00Z',
			body_html: '<p>Reply body copy</p>',
			is_deleted: false,
			can_edit: true,
			can_remove: true,
			can_restore: true,
			reactions: [],
		},
	],
	canModerate: true,
	canReply: true,
	mentionableSingers: [{ id: 14, name: 'Avery Singer', avatar_url: '/avery.jpg' }],
	setSidebarOpen: vi.fn(),
	...overrides,
});

describe('Forum thread show page', () => {
	beforeEach(() => {
		useMediaQuery.mockReturnValue(true);
	});

	it('links the attached event from thread metadata', () => {
		const props = createProps();
		props.topic.attachable = {
			id: 31,
			type: 'event',
			title: 'Winter Concert',
			start_date: '2026-10-28T12:00:00Z',
		};

		render(<Show {...props} />);

		const attachableTitle = screen.getByText('Winter Concert');
		const startDate = screen.getByText(/Oct.*2026/i);

		expect(attachableTitle.closest('a').getAttribute('href')).toBe('/events.show/31');
		expect(within(screen.getByTestId('thread-metadata')).getByRole('img', { name: 'Event' })).toBeTruthy();
		expect(attachableTitle.parentElement.parentElement).toBe(startDate.parentElement);
	});

	it('shows channel overview and members in the thread sidebar', () => {
		render(
			<Show
				{...createProps({
					category: {
						id: 8,
						title: 'Announcements',
						is_choir_wide: false,
						ensembles: [{ id: 2, name: 'Sopranos' }],
						available_filters: [{ id: 'ensemble-2', label: 'Ensemble: Sopranos' }],
						members: [{ id: 10, name: 'Thread author', avatar_url: '/author.jpg' }],
					},
					canManageCategories: true,
				})}
			/>
		);

		const overview = screen.getByRole('region', { name: 'Channel overview' });
		const members = screen.getByRole('region', { name: 'Channel members' });
		const channelEditLinks = screen
			.getAllByRole('link', { name: 'Edit' })
			.filter(link => link.getAttribute('href').startsWith('/forum.categories.edit/'));

		expect(within(overview).getByText('Ensemble: Sopranos')).toBeTruthy();
		expect(channelEditLinks.map(link => link.getAttribute('href'))).toEqual([
			'/forum.categories.edit/8',
			'/forum.categories.edit/8?tab=members',
		]);
		expect(
			within(overview)
				.getByRole('link', { name: '#Announcements' })
				.getAttribute('href')
		).toBe('/forum.categories.topics.index/8');
		expect(within(members).getByRole('link', { name: 'Thread author' })).toBeTruthy();
	});

	it('uses separate sidebar sections without a desktop replies heading', () => {
		render(<Show {...createProps()} />);

		expect(screen.queryByRole('tab')).toBeNull();
		expect(screen.getByRole('region', { name: 'Channel overview' })).toBeTruthy();
		expect(screen.getByRole('region', { name: 'Channel members' })).toBeTruthy();
		expect(screen.getByRole('heading', { name: 'Channel overview' })).toBeTruthy();
		expect(screen.getByRole('heading', { name: 'Channel members' })).toBeTruthy();
		expect(screen.queryByRole('heading', { name: 'Replies' })).toBeNull();
	});

	it('shows replies and a combined channel overview as mobile tabs', () => {
		useMediaQuery.mockReturnValue(false);
		render(
			<Show
				{...createProps({
					category: {
						id: 8,
						title: 'Announcements',
						is_choir_wide: false,
						ensembles: [{ id: 2, name: 'Sopranos' }],
						available_filters: [{ id: 'ensemble-2', label: 'Ensemble: Sopranos' }],
						members: [{ id: 10, name: 'Thread author', avatar_url: '/author.jpg' }],
					},
					canManageCategories: true,
				})}
			/>
		);

		const tabs = screen.getAllByRole('tab');
		expect(tabs.map(tab => tab.textContent)).toEqual(['Replies', 'Channel overview']);
		expect(screen.getByRole('link', { name: 'Reply author' })).toBeTruthy();
		expect(screen.queryByRole('region', { name: 'Channel overview' })).toBeNull();

		fireEvent.click(tabs[1]);
		expect(screen.getByRole('region', { name: 'Channel overview' })).toBeTruthy();
		expect(
			screen
				.getAllByRole('link', { name: 'Edit' })
				.find(link => link.getAttribute('href').startsWith('/forum.categories.edit/'))
				.getAttribute('href')
		).toBe('/forum.categories.edit/8');
		expect(screen.getByRole('region', { name: 'Channel members' })).toBeTruthy();
		expect(screen.getByText('Ensemble: Sopranos')).toBeTruthy();
		expect(
			within(screen.getByRole('region', { name: 'Channel members' })).getByRole('link', {
				name: 'Thread author',
			})
		).toBeTruthy();
	});

	it('keeps the replies tab when a thread has no channel', () => {
		useMediaQuery.mockReturnValue(false);
		render(<Show {...createProps({ category: { id: null, title: null } })} />);

		expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Replies']);
		expect(screen.getByRole('link', { name: 'Reply author' })).toBeTruthy();
	});

	it('uses the rich text input when composing a reply', () => {
		render(<Show {...createProps()} />);

		expect(screen.getByTestId('rich-text-input')).toBeTruthy();
	});

	it('links thread editing to its dedicated edit page', () => {
		render(<Show {...createProps()} />);

		expect(screen.getByRole('link', { name: 'Edit' }).getAttribute('href')).toBe('/forum.topics.edit/5');
	});

	it('shows the follow action and reflects the current follow state', () => {
		const props = createProps();
		const { rerender } = render(<Show {...props} />);
		const followButton = screen.getByRole('button', { name: 'Subscribe to thread' });

		expect(followButton.textContent).toContain('Subscribe');
		expect(followButton.querySelector('[data-icon="bell"]')).toBeTruthy();
		expect(screen.getAllByRole('button', { name: 'Subscribe to thread' })).toHaveLength(1);

		rerender(<Show {...createProps({ topic: { ...props.topic, is_following: true } })} />);

		const unfollowButton = screen.getByRole('button', { name: 'Unsubscribe from thread' });
		expect(unfollowButton.textContent).toContain('Unsubscribe');
		expect(unfollowButton.querySelector('[data-icon="bell"]')).toBeTruthy();
	});

	it('uses the nested followed-topic routes and current follow record ID', () => {
		router.post.mockClear();
		router.delete.mockClear();
		const props = createProps();
		const { rerender } = render(<Show {...props} />);

		fireEvent.click(screen.getByRole('button', { name: 'Subscribe to thread' }));

		expect(router.post).toHaveBeenCalledWith('/forum.topics.followed.store/5', {}, { preserveScroll: true });

		rerender(<Show {...createProps({ topic: { ...props.topic, is_following: true, follow_id: 17 } })} />);
		fireEvent.click(screen.getByRole('button', { name: 'Unsubscribe from thread' }));

		expect(router.delete).toHaveBeenCalledWith('/forum.topics.followed.destroy/5/17', { preserveScroll: true });
	});

	it('renders thread content in its page header alongside reply actions', () => {
		render(<Show {...createProps()} />);

		const pageHeader = screen.getByTestId('thread-page-header');
		const metadata = screen.getByTestId('thread-metadata');
		const body = screen.getByText('Thread body copy');
		const replyCard = screen.getByRole('article');

		expect(within(pageHeader).getByRole('heading', { name: 'Pinned thread' })).toBeTruthy();
		expect(
			within(metadata)
				.getByRole('link', { name: 'Thread author' })
				.getAttribute('href')
		).toBe('/singers.show/10');
		expect(within(metadata).getByText('#Announcements')).toBeTruthy();
		expect(body.parentElement.previousElementSibling).toBe(metadata);
		expect(screen.getByRole('link', { name: 'Reply author' }).getAttribute('href')).toBe('/singers.show/12');
		expect(within(replyCard).getByRole('button', { name: 'Reply', exact: true })).toBeTruthy();
		expect(screen.getByRole('main').contains(screen.getByRole('link', { name: 'Reply author' }))).toBe(true);
	});

	it('shows full date and time tooltips on thread and reply timestamps', () => {
		render(<Show {...createProps()} />);

		const timestamps = document.querySelectorAll('time[datetime="2026-10-28T12:00:00Z"]');

		expect(timestamps.length).toBeGreaterThan(1);
		timestamps.forEach(timestamp => {
			const tooltipTrigger = timestamp.closest('button').parentElement;

			expect(timestamp.getAttribute('title')).toBeNull();
			fireEvent.mouseEnter(tooltipTrigger);

			const tooltip = screen.getByRole('tooltip');

			expect(tooltip.textContent).toContain('2026');
			expect(tooltip.textContent).toMatch(/\d{1,2}:\d{2}/);
			fireEvent.mouseLeave(tooltipTrigger);
		});
	});

	it('uses secondary intents for edit, pin, and lock and primary intents for unpin and unlock', () => {
		const props = createProps();
		const { rerender } = render(<Show {...props} />);
		const headerActions = screen.getByTestId('thread-header-actions');

		expect(
			within(headerActions)
				.getByRole('button', { name: 'Edit' })
				.getAttribute('data-intent')
		).toBe('secondary');
		expect(
			within(headerActions)
				.getByRole('button', { name: 'Lock' })
				.getAttribute('data-intent')
		).toBe('secondary');
		expect(
			within(headerActions)
				.getByRole('button', { name: 'Unpin' })
				.getAttribute('data-intent')
		).toBe('primary');
		expect(
			within(headerActions)
				.getByRole('button', { name: 'Unpin' })
				.querySelector('.fa-thumbtack')
				?.getAttribute('data-icon-type')
		).toBe('solid');

		rerender(
			<Show
				{...createProps({
					topic: { ...props.topic, is_locked: true, is_pinned: false },
				})}
			/>
		);

		expect(
			within(headerActions)
				.getByRole('button', { name: 'Unlock' })
				.getAttribute('data-intent')
		).toBe('primary');
		expect(
			within(headerActions)
				.getByRole('button', { name: 'Pin' })
				.getAttribute('data-intent')
		).toBe('secondary');
		expect(
			within(headerActions)
				.getByRole('button', { name: 'Pin' })
				.querySelector('.fa-thumbtack')
				?.getAttribute('data-icon-type')
		).toBe('light');
	});

	it('only shows restore actions for deleted threads and replies', () => {
		const props = createProps();
		const { rerender } = render(<Show {...props} />);

		expect(screen.queryByRole('button', { name: /restore/i })).toBeNull();

		rerender(
			<Show
				{...createProps({
					topic: { ...props.topic, is_deleted: true },
					replies: [{ ...props.replies[0], is_deleted: true }],
				})}
			/>
		);

		const headerActions = screen.getByTestId('thread-header-actions');
		const reply = screen.getByRole('article');
		expect(within(headerActions).getByRole('button', { name: /restore thread/i })).toBeTruthy();
		expect(within(reply).getByRole('button', { name: 'Restore' })).toBeTruthy();
	});

	it('keeps reply details visible while editing the body', () => {
		render(<Show {...createProps()} />);

		const replyCard = screen.getByRole('article');
		fireEvent.click(within(replyCard).getByRole('button', { name: 'Edit reply' }));

		expect(within(replyCard).getByRole('textbox', { name: 'Edit reply (Markdown supported)' })).toBeTruthy();
		expect(within(replyCard).getByText('Reply author')).toBeTruthy();
	});

	it('offers active singer mentions in reply composers and reply editing', () => {
		render(<Show {...createProps()} />);

		expect(screen.getAllByTestId('rich-text-input')).toHaveLength(1);
		expect(screen.getAllByTestId('rich-text-input')[0].getAttribute('data-mentionable-singers')).toBe('14');

		fireEvent.click(within(screen.getByRole('article')).getByRole('button', { name: 'Edit reply' }));

		expect(screen.getAllByTestId('rich-text-input')).toHaveLength(2);
		screen
			.getAllByTestId('rich-text-input')
			.forEach(input => expect(input.getAttribute('data-mentionable-singers')).toBe('14'));
	});

	it('lets moderators remove another member’s reply without editing it', () => {
		const reply = { ...createProps().replies[0], can_edit: false };
		render(<Show {...createProps({ replies: [reply] })} />);

		const replyCard = screen.getByRole('article');
		expect(within(replyCard).queryByRole('button', { name: 'Edit' })).toBeNull();
		fireEvent.click(within(replyCard).getByRole('button', { name: 'Open reply actions' }));

		const actions = within(replyCard).getByRole('menu');
		expect(within(actions).queryByRole('menuitem', { name: 'Edit' })).toBeNull();
		expect(within(actions).getByRole('menuitem', { name: 'Remove' })).toBeTruthy();
	});

	it('lets users remove a reply from its actions menu', () => {
		const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
		router.delete.mockClear();
		render(<Show {...createProps()} />);

		fireEvent.click(screen.getByRole('button', { name: 'Open reply actions' }));
		fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Remove' }));

		expect(router.delete).toHaveBeenCalledWith('/forum.replies.destroy/21', { preserveScroll: true });
		confirm.mockRestore();
	});
});
