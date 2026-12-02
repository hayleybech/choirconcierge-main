import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import ChannelsTableMobile from './ChannelsTableMobile';

vi.mock('@inertiajs/react', () => ({
	Link: ({ href, children }) => <a href={href}>{children}</a>,
}));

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

test('shows channel availability, thread links, and management actions on mobile', async () => {
	const user = userEvent.setup();
	const editChannel = vi.fn();
	const deleteChannel = vi.fn();

	render(
		<ChannelsTableMobile
			categories={channels}
			canManageCategories
			showEditCategory={editChannel}
			showDeleteCategory={deleteChannel}
		/>
	);

	const channelItem = screen.getByText('Announcements').closest('li');
	expect(within(channelItem).getByText('Choir-wide')).toBeInTheDocument();
	expect(within(channelItem).getByRole('link', { name: '2 threads' })).toHaveAttribute(
		'href',
		'/forum.categories.topics.index/4'
	);

	await user.click(within(channelItem).getByRole('button', { name: 'Edit' }));
	await user.click(within(channelItem).getByRole('button', { name: 'Delete' }));

	expect(editChannel).toHaveBeenCalledWith(channels[0]);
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
