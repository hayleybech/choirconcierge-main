import React from 'react';
import { render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import ChannelsTable from './ChannelsTable';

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
		topics_count: 3,
		can_view_topics: true,
	},
];

test('shows channel details and management actions for channel managers', () => {
	const editChannel = vi.fn();
	const deleteChannel = vi.fn();

	render(
		<ChannelsTable
			categories={channels}
			canManageCategories
			showEditCategory={editChannel}
			showDeleteCategory={deleteChannel}
		/>
	);

	const channelRow = screen.getByRole('row', { name: /Announcements/ });

	expect(within(channelRow).getByText('Choir-wide')).toBeInTheDocument();
	expect(within(channelRow).getByRole('link', { name: '3 threads' })).toHaveAttribute(
		'href',
		'/forum.categories.topics.index/4'
	);

	within(channelRow)
		.getByRole('button', { name: 'Edit' })
		.click();
	within(channelRow)
		.getByRole('button', { name: 'Delete' })
		.click();

	expect(editChannel).toHaveBeenCalledWith(channels[0]);
	expect(deleteChannel).toHaveBeenCalledWith(channels[0]);
});

test('hides channel management actions from members without management permission', () => {
	render(<ChannelsTable categories={channels} canManageCategories={false} />);

	const channelRow = screen.getByRole('row', { name: /Announcements/ });

	expect(within(channelRow).queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
	expect(within(channelRow).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
});