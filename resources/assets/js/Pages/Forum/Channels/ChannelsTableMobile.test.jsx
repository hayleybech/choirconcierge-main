import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import ChannelsTableMobile from './ChannelsTableMobile';

vi.mock('@inertiajs/react', async () => {
	const React = await import('react');

	return {
		Link: React.forwardRef(({ href, children }, ref) => (
			<a href={href} ref={ref}>
				{children}
			</a>
		)),
	};
});

vi.mock('../../../hooks/useRoute', () => ({
	default: () => ({
		route: (name, params = {}) => `/${name}${params.forum_category ? `/${params.forum_category}` : ''}`,
	}),
}));

const channels = [
	{
		id: 4,
		title: 'Announcements',
		is_choir_wide: true,
		ensembles: [],
		topics_count: 2,
		can_view_topics: true,
	},
	{
		id: 9,
		title: 'Soprano rehearsal',
		is_choir_wide: false,
		ensembles: [{ id: 3, name: 'Sopranos' }],
		topics_count: 0,
		can_view_topics: false,
	},
];

test('shows channel availability and links managers to the edit page on mobile', async () => {
	const user = userEvent.setup();
	const deleteChannel = vi.fn();

	render(<ChannelsTableMobile categories={channels} canManageCategories showDeleteCategory={deleteChannel} />);

	const channelItem = screen.getByText('Announcements').closest('li');
	expect(within(channelItem).getByRole('link', { name: 'Announcements' })).toHaveAttribute(
		'href',
		'/forum.categories.topics.index/4'
	);
	expect(within(channelItem).getByText('Choir-wide')).toBeInTheDocument();
	expect(within(channelItem).getByRole('link', { name: '2 threads' })).toHaveAttribute(
		'href',
		'/forum.categories.topics.index/4'
	);

	await user.click(within(channelItem).getByRole('button', { name: 'Open actions' }));
	expect(
		within(channelItem)
			.getByText('Edit')
			.closest('a')
	).toHaveAttribute('href', '/forum.categories.edit/4');
	await user.click(within(channelItem).getByText('Delete'));

	expect(deleteChannel).toHaveBeenCalledWith(channels[0]);
});

test('hides inaccessible thread counts and shows ensemble availability', () => {
	render(<ChannelsTableMobile categories={[channels[1]]} canManageCategories={false} />);

	const channelItem = screen.getByText('Soprano rehearsal').closest('li');
	expect(within(channelItem).getByText('Sopranos')).toBeInTheDocument();
	expect(within(channelItem).getByLabelText('Restricted')).toBeInTheDocument();
	expect(within(channelItem).queryByRole('link')).not.toBeInTheDocument();
	expect(within(channelItem).queryByRole('button')).not.toBeInTheDocument();
});

test('shows the empty state when no channels exist', () => {
	render(<ChannelsTableMobile categories={[]} canManageCategories={false} />);

	expect(screen.getByText('No channels have been created yet.')).toBeInTheDocument();
});
