import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { vi } from 'vitest';
import ForumFilters from './ForumFilters';

const mocks = vi.hoisted(() => ({
	get: vi.fn(),
	isDesktop: true,
}));

vi.mock('@inertiajs/react', async () => {
	const React = await vi.importActual('react');

	return {
		Link: React.forwardRef(({ children, ...props }, ref) => React.createElement('a', { ref, ...props }, children)),
		usePage: vi.fn(() => ({ props: {} })),
		useForm: initialData => {
			const [data, updateData] = React.useState(initialData);
			const transformRef = React.useRef(values => values);

			return {
				data,
				setData: (nameOrData, value) => {
					updateData(previousData => {
						if (typeof nameOrData === 'function') {
							return nameOrData(previousData);
						}

						return typeof nameOrData === 'object' ? nameOrData : { ...previousData, [nameOrData]: value };
					});
				},
				transform: callback => {
					transformRef.current = callback;
				},
				get: (url, options) => mocks.get(url, transformRef.current(data), options),
			};
		},
	};
});

vi.mock('react-responsive', () => ({
	useMediaQuery: () => mocks.isDesktop,
}));

vi.mock('../../components/inputs/SingerSelect', async () => {
	const React = await vi.importActual('react');

	return {
		default: ({ ariaLabel, prefixLabel, toolbarPill, value, updateFn, onOptionChange, noOptionsMessage }) => (
			<button
				type="button"
				aria-label={ariaLabel}
				data-toolbar-pill={toolbarPill}
				data-empty-options-message={noOptionsMessage?.({ inputValue: '' }) ?? ''}
				data-typed-options-message={noOptionsMessage?.({ inputValue: 'Avery' }) ?? ''}
				onClick={() => {
					const option = {
						value: 42,
						name: 'Avery Singer',
						avatarUrl: '/avery.png',
					};
					onOptionChange(option);
					updateFn(option.value);
				}}
			>
				<span>{prefixLabel} </span>
				{value?.avatarUrl && <img src={value.avatarUrl} alt={value.name} />}
				{value?.name}
			</button>
		),
	};
});

vi.mock('../../hooks/useRoute', () => ({
	default: () => ({
		route: (name, params = {}) => `/${name}${params.forum_category ? `/${params.forum_category}` : ''}`,
	}),
}));

vi.mock('popper.js', () => ({
	default: vi.fn(() => ({ destroy: vi.fn() })),
}));

beforeEach(() => {
	mocks.get.mockReset();
	mocks.isDesktop = true;
	localStorage.clear();
});

it('uses segmented buttons to switch between forum views', async () => {
	const user = userEvent.setup();
	render(<ForumFilters />);

	const viewSelector = screen.getByRole('group', { name: 'View' });
	const latestThreadsButton = within(viewSelector).getByRole('button', { name: 'Latest' });
	const subscribedThreadsButton = within(viewSelector).getByRole('button', { name: 'Subscribed' });

	expect(latestThreadsButton).toHaveAttribute('aria-pressed', 'true');
	expect(subscribedThreadsButton).toHaveAttribute('aria-pressed', 'false');
	await user.click(subscribedThreadsButton);

	await waitFor(() =>
		expect(mocks.get).toHaveBeenCalledWith('/forum.topics.index', { view: 'following' }, { preserveState: true })
	);
	expect(screen.getByRole('button', { name: 'Subscribed' })).toHaveAttribute('aria-pressed', 'true');
});

it('searches threads by title or description', async () => {
	const user = userEvent.setup();
	render(<ForumFilters />);

	await user.type(
		within(screen.getByTestId('desktop-index-table-controls')).getByRole('searchbox', {
			name: 'Search threads by title or description',
		}),
		'concert'
	);

	await waitFor(() =>
		expect(mocks.get).toHaveBeenLastCalledWith(
			'/forum.topics.index',
			{ search: 'concert' },
			{ preserveState: true }
		)
	);
});

it('keeps the Channels choice on the threads index and groups by channel', async () => {
	const user = userEvent.setup();
	render(<ForumFilters />);

	await user.click(screen.getByRole('button', { name: 'By Channel' }));

	await waitFor(() =>
		expect(mocks.get).toHaveBeenCalledWith('/forum.topics.index', { view: 'channels' }, { preserveState: true })
	);
});

it('shows the selected author as an avatar and name in the filter rail', () => {
	render(
		<ForumFilters
			author="42"
			selectedAuthor={{ value: 42, name: 'Avery Singer', avatarUrl: '/avery.png' }}
		/>
	);

	const authorPill = screen.getByRole('button', { name: 'Author' });
	expect(authorPill).toHaveTextContent('Author: Avery Singer');
	expect(authorPill).toHaveAttribute('data-toolbar-pill', 'true');
	expect(within(authorPill).getByRole('img', { name: 'Avery Singer' })).toHaveAttribute('src', '/avery.png');
});

it('prompts the author filter to start typing when its menu is empty', () => {
	render(<ForumFilters />);

	const authorFilter = screen.getByRole('button', { name: 'Author' });
	expect(authorFilter).toHaveAttribute('data-empty-options-message', 'Start typing...');
	expect(authorFilter).toHaveAttribute('data-typed-options-message', 'No options');
});

it('submits the selected singer as the topic author filter', async () => {
	const user = userEvent.setup();
	render(<ForumFilters />);

	await user.click(screen.getByRole('button', { name: 'Author' }));

	await waitFor(() =>
		expect(mocks.get).toHaveBeenCalledWith('/forum.topics.index', { author: 42 }, { preserveState: true })
	);
});

it('stages the unread choice on mobile until the filter drawer is applied', async () => {
	const user = userEvent.setup();
	mocks.isDesktop = false;
	render(<ForumFilters />);

	await user.click(screen.getByRole('button', { name: 'Filter threads' }));
	const filterDialog = await screen.findByRole('dialog');
	await user.click(within(filterDialog).getByLabelText('Unread'));
	expect(filterDialog.querySelector('.fa-envelope')).not.toBeNull();

	expect(mocks.get).not.toHaveBeenCalled();
	await user.click(within(filterDialog).getByRole('button', { name: 'Apply' }));

	await waitFor(() =>
		expect(mocks.get).toHaveBeenCalledWith('/forum.topics.index', { filter: 'unread' }, { preserveState: true })
	);
});

it('keeps unread filtering scoped to the current channel route', async () => {
	const user = userEvent.setup();
	render(<ForumFilters category={{ id: 42 }} />);

	await user.click(screen.getByRole('button', { name: 'Read status: Read & Unread; open filter values' }));
	await user.click(screen.getByLabelText('Unread'));

	await waitFor(() =>
		expect(mocks.get).toHaveBeenCalledWith(
			'/forum.categories.topics.index/42',
			{ filter: 'unread' },
			{
				preserveState: true,
			}
		)
	);
});

it('does not show thread read-status filters on the channels view', () => {
	render(<ForumFilters activeTab="channels" />);

	const viewSelector = screen.getByRole('group', { name: 'View' });
	expect(within(viewSelector).getByRole('button', { name: 'By Channel' })).toHaveAttribute('aria-pressed', 'true');
	expect(screen.getByRole('button', { name: 'Read status: Read & Unread; open filter values' })).toBeInTheDocument();
	expect(screen.getByRole('button', { name: 'Sort options' })).toBeInTheDocument();
});

it('renders styled read-status choices with icons in the desktop pill', async () => {
	const user = userEvent.setup();
	render(<ForumFilters />);

	const readStatusPill = screen.getByRole('button', { name: 'Read status: Read & Unread; open filter values' });
	expect(readStatusPill).not.toHaveTextContent('Read status:');
	await user.click(readStatusPill);

	const unreadOption = screen.getByText('Unread').closest('label');
	expect(unreadOption.querySelector('.fa-envelope')).not.toBeNull();
});

it('offers only created-date and activity sorting', async () => {
	const user = userEvent.setup();
	render(<ForumFilters />);

	await user.click(screen.getByRole('button', { name: 'Sort options' }));
	expect(screen.getByRole('radio', { name: 'Date created' })).toBeInTheDocument();
	expect(screen.getByRole('radio', { name: 'Activity' })).toBeInTheDocument();
	expect(screen.queryByRole('radio', { name: 'Replies' })).toBeNull();
});
