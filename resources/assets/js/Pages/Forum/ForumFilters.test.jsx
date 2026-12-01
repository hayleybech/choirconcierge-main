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
					updateData(previousData =>
						typeof nameOrData === 'object'
							? nameOrData
							: { ...previousData, [nameOrData]: value }
					);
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

it('uses the desktop filter pills to switch between forum views', async () => {
	const user = userEvent.setup();
	render(<ForumFilters />);

	await user.click(screen.getByRole('button', { name: 'View: Latest threads; open filter values' }));
	await user.click(screen.getByLabelText('Followed threads'));

	await waitFor(() => expect(mocks.get).toHaveBeenCalledWith('/forum.following.index', {}, { preserveState: true }));
});

it('routes the Channels choice to the channel listing', async () => {
	const user = userEvent.setup();
	render(<ForumFilters />);

	await user.click(screen.getByRole('button', { name: 'View: Latest threads; open filter values' }));
	await user.click(screen.getByLabelText('Channels'));

	await waitFor(() => expect(mocks.get).toHaveBeenCalledWith('/forum.categories.index', {}, { preserveState: true }));
});

it('stages the unread choice on mobile until the filter drawer is applied', async () => {
	const user = userEvent.setup();
	mocks.isDesktop = false;
	render(<ForumFilters />);

	await user.click(screen.getByRole('button', { name: 'Filter threads' }));
	const filterDialog = await screen.findByRole('dialog');
	await user.click(within(filterDialog).getByLabelText('Unread'));

	expect(mocks.get).not.toHaveBeenCalled();
	await user.click(within(filterDialog).getByRole('button', { name: 'Apply' }));

	await waitFor(() =>
		expect(mocks.get).toHaveBeenCalledWith('/forum.topics.index', { filter: 'unread' }, { preserveState: true })
	);
});

it('keeps unread filtering scoped to the current channel route', async () => {
	const user = userEvent.setup();
	render(<ForumFilters category={{ id: 42 }} />);

	await user.click(screen.getByRole('button', { name: 'Read status: All threads; open filter values' }));
	await user.click(screen.getByLabelText('Unread'));

	await waitFor(() =>
		expect(mocks.get).toHaveBeenCalledWith('/forum.categories.topics.index/42', { filter: 'unread' }, {
			preserveState: true,
		})
	);
});

it('does not show thread read-status filters on the channels view', () => {
	render(<ForumFilters activeTab="categories" />);

	expect(screen.getByRole('button', { name: 'View: Channels; open filter values' })).toBeInTheDocument();
	expect(screen.queryByRole('button', { name: 'Read status: All threads; open filter values' })).toBeNull();
});
