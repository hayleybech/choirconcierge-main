import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import Index from './Index';

vi.mock('@inertiajs/react', () => ({
	router: { delete: vi.fn() },
}));

vi.mock('../../../Layouts/TenantLayout', () => ({ default: ({ children }) => children }));
vi.mock('../../../components/AppHead', () => ({ default: () => null }));
vi.mock('../../../components/Badge', () => ({ default: ({ children }) => <span>{children}</span> }));
vi.mock('../../../components/EmptyState', () => ({ default: () => null }));
vi.mock('../../../components/Icon', () => ({ default: () => null }));
vi.mock('../../../components/inputs/ButtonV2', () => ({
	default: ({ children, href, onClick }) =>
		href ? <a href={href}>{children}</a> : <button onClick={onClick}>{children}</button>,
}));
vi.mock('../../../hooks/useRoute', () => ({
	default: () => ({
		route: (name, params = {}) => `/${name}${params.forum_category ? `/${params.forum_category}` : ''}`,
	}),
}));
vi.mock('../ForumPageLayout', () => ({
	default: ({ actions, children }) => (
		<div>
			{actions.map(action => (
				<a key={action.label} href={action.url}>
					{action.label}
				</a>
			))}
			{children}
		</div>
	),
}));
vi.mock('../ChannelBadge', () => ({ ChannelName: ({ name }) => <span>{name}</span> }));
vi.mock('../Topics/TopicList', () => ({ default: () => null }));

const categories = [
	{
		id: 4,
		title: 'Announcements',
		is_choir_wide: true,
		ensembles: [],
		can_view_topics: true,
		topics: [],
	},
];

test('links channel managers to dedicated create and edit pages', () => {
	render(<Index categories={categories} canManageCategories />);

	expect(screen.getByRole('link', { name: 'New channel' })).toHaveAttribute('href', '/forum.categories.create');
	expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', '/forum.categories.edit/4');
	expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});
