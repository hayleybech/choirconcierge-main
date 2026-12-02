import React from 'react';
import { render, screen, within } from '@testing-library/react';
import ChannelSidebar from './ChannelSidebar';

vi.mock('./MemberLink', () => ({
	default: ({ children, membershipId }) => <a href={`/members/${membershipId}`}>{children}</a>,
}));

vi.mock('../../hooks/useRoute', () => ({
	default: () => ({
		route: (name, params) => `/${name}/${params.forum_category}`,
	}),
}));

describe('ChannelSidebar', () => {
	it('shows the channel access overview and available members', () => {
		render(
			<ChannelSidebar
				category={{
					id: 8,
					title: 'Announcements',
					description: 'News and announcements for members.',
					is_choir_wide: false,
					ensembles: [{ id: 2, name: 'Sopranos' }],
					members: [{ id: 10, name: 'Alex Singer', avatar_url: '/alex.jpg' }],
				}}
			/>
		);

		const overview = screen.getByRole('region', { name: 'Channel overview' });
		const members = screen.getByRole('region', { name: 'Channel members' });

		expect(within(overview).getByText('News and announcements for members.')).toBeTruthy();
		expect(within(overview).getByText('Sopranos')).toBeTruthy();
		expect(within(overview).getByRole('link', { name: 'Announcements' }).getAttribute('href')).toBe(
			'/forum.categories.topics.index/8'
		);
		expect(
			within(members)
				.getByRole('link', { name: 'Alex Singer' })
				.getAttribute('href')
		).toBe('/members/10');
		expect(
			within(members)
				.getByRole('img', { name: 'Alex Singer' })
				.getAttribute('src')
		).toBe('/alex.jpg');
	});

	it('shows choir-wide access for channels available to every active member', () => {
		render(
			<ChannelSidebar
				category={{
					id: 8,
					title: 'Announcements',
					is_choir_wide: true,
					members: [],
				}}
			/>
		);

		expect(screen.getByText('Available to all active choir members.')).toBeTruthy();
		expect(screen.getByText('No active members have access to this channel.')).toBeTruthy();
	});
});
