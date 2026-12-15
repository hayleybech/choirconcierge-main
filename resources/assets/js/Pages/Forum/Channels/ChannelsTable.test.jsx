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

test('shows channel details and links channel managers to the edit page', () => {
	const deleteChannel = vi.fn();

	render(
		<ChannelsTable
			categories={channels}
			canManageCategories
			showEnsemblesColumn
			showDeleteCategory={deleteChannel}
		/>
	);

	const channelRow = screen.getByRole('row', { name: /Announcements/ });

	expect(within(channelRow).getByRole('link', { name: 'Announcements' })).toHaveAttribute(
		'href',
		'/forum.categories.topics.index/4'
	);
	expect(within(channelRow).getByText('All Ensembles')).toBeInTheDocument();
	expect(screen.getByRole('columnheader', { name: 'Ensembles' })).toBeInTheDocument();
	expect(screen.queryByRole('columnheader', { name: 'Availability' })).not.toBeInTheDocument();
	expect(within(channelRow).getByRole('link', { name: '3 threads' })).toHaveAttribute(
		'href',
		'/forum.categories.topics.index/4'
	);

	expect(within(channelRow).getByRole('link', { name: 'Edit' })).toHaveAttribute('href', '/forum.categories.edit/4');
	within(channelRow)
		.getByRole('button', { name: 'Delete' })
		.click();

	expect(deleteChannel).toHaveBeenCalledWith(channels[0]);
});

test('hides the ensembles column when the choir has one ensemble', () => {
	render(<ChannelsTable categories={channels} canManageCategories={false} showEnsemblesColumn={false} />);

	const channelRow = screen.getByRole('row', { name: /Announcements/ });

	expect(screen.queryByRole('columnheader', { name: 'Ensembles' })).not.toBeInTheDocument();
	expect(within(channelRow).queryByText('All Ensembles')).not.toBeInTheDocument();
});

test('spans the empty state across the remaining columns when the ensembles column is hidden', () => {
	render(<ChannelsTable categories={[]} canManageCategories={false} showEnsemblesColumn={false} />);

	expect(screen.getByText('No channels have been created yet.').closest('td')).toHaveAttribute('colspan', '3');
});

test('hides channel management actions from members without management permission', () => {
	render(<ChannelsTable categories={channels} canManageCategories={false} />);

	const channelRow = screen.getByRole('row', { name: /Announcements/ });

	expect(within(channelRow).queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
	expect(within(channelRow).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
});
