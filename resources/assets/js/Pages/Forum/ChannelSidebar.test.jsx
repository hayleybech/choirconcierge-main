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
					available_to_all: false,
					available_filters: [
						{ id: 'ensemble-2', label: 'Ensemble: Sopranos' },
						{ id: 'voice-part-4', label: 'Voice part: Alto' },
					],
					members: [
						{
							id: 10,
							name: 'Alex Singer',
							avatar_url: '/alex.jpg',
							roles: [{ id: 1, name: 'Section Leader' }],
							voice_parts: [{ id: 4, title: 'Alto', colour: 'purple' }],
						},
						{
							id: 11,
							name: 'Channel Mod',
							is_moderator: true,
							roles: [],
							voice_parts: [],
						},
					],
				}}
			/>
		);

		const overview = screen.getByRole('region', { name: 'Channel overview' });
		const members = screen.getByRole('region', { name: 'Channel members' });

		expect(within(overview).getByText('News and announcements for members.')).toBeTruthy();
		expect(within(overview).getByText('Available to:')).toBeTruthy();
		expect(within(overview).getByText('Ensemble: Sopranos')).toBeTruthy();
		expect(within(overview).getByText('Voice part: Alto')).toBeTruthy();
		expect(within(overview).getByRole('link', { name: 'Announcements' }).getAttribute('href')).toBe(
			'/forum.categories.topics.index/8'
		);
		expect(within(members).getAllByRole('link').map(link => link.textContent)).toEqual([
			'Channel Mod',
			'Alex Singer',
		]);
		expect(within(members).getByText('Channel Moderator')).toBeTruthy();
		expect(within(members).getByText('Alto')).toBeTruthy();
		expect(within(members).getByText('Section Leader')).toBeTruthy();
		expect(within(members).getByRole('link', { name: 'Alex Singer' }).getAttribute('href')).toBe('/members/10');
		expect(
			within(members)
				.getByRole('img', { name: 'Alex Singer' })
				.getAttribute('src')
		).toBe('/alex.jpg');
	});

	it('shows all-active-singers access for channels available to every active member', () => {
		render(
			<ChannelSidebar
				category={{
 				id: 8,
 				title: 'Announcements',
 				is_choir_wide: true,
 				available_to_all: true,
 				available_filters: [],
 				members: [],
				}}
			/>
		);

		expect(screen.getByText('Available to:')).toBeTruthy();
		expect(screen.getByText('All active singers')).toBeTruthy();
		expect(screen.getByText('No active members have access to this channel.')).toBeTruthy();
	});
});
