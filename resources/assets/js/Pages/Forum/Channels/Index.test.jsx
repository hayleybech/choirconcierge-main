import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import Index from './Index';

vi.mock('@inertiajs/react', () => ({
	router: { delete: vi.fn() },
}));

vi.mock('../../../Layouts/TenantLayout', () => ({ default: ({ children }) => children }));
vi.mock('../../../components/AppHead', () => ({ default: () => null }));
vi.mock('../../../hooks/useRoute', () => ({ default: () => ({ route: name => `/${name}` }) }));
vi.mock('../ForumPageLayout', () => ({
	default: ({ actions, children, title }) => (
		<div>
			<h1>{title}</h1>
			{actions.map(action => (
				<a key={action.label} href={action.url}>
					{action.label}
				</a>
			))}
			{children}
		</div>
	),
}));
vi.mock('./ChannelsTable', () => ({ default: () => <div data-testid="desktop-channels-table" /> }));
vi.mock('./ChannelsTableMobile', () => ({ default: () => <div data-testid="mobile-channels-table" /> }));

test('renders desktop and mobile channel table layouts', () => {
	render(<Index categories={[]} ensembles={[]} canManageCategories={false} />);

	expect(screen.getByTestId('desktop-channels-table')).toBeInTheDocument();
	expect(screen.getByTestId('mobile-channels-table')).toBeInTheDocument();
});

test('allows channel managers to open the dedicated create page', () => {
	render(<Index categories={[]} ensembles={[]} canManageCategories />);

	expect(screen.getByRole('link', { name: 'Add channel' })).toHaveAttribute('href', '/forum.categories.create');
});

test('hides the add action from members without channel management permission', () => {
	render(<Index categories={[]} ensembles={[]} canManageCategories={false} />);

	expect(screen.queryByRole('link', { name: 'Add channel' })).not.toBeInTheDocument();
});
