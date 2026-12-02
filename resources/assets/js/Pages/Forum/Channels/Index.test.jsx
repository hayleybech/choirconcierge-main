import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import Index from './Index';

vi.mock('@inertiajs/react', () => ({
	router: { delete: vi.fn() },
}));

vi.mock('../../../Layouts/TenantLayout', () => ({ default: ({ children }) => children }));
vi.mock('../../../components/AppHead', () => ({ default: () => null }));
vi.mock('../../../hooks/useRoute', () => ({ default: () => ({ route: name => `/${name}` }) }));
vi.mock('../CategoryForm', () => ({
	default: ({ category }) => <p>{category ? 'Edit channel form' : 'Create channel form'}</p>,
}));
vi.mock('../ForumPageLayout', () => ({
	default: ({ actions, children, title }) => (
		<div>
			<h1>{title}</h1>
			{actions.map(action => (
				<button key={action.label} type="button" onClick={action.onClick}>
					{action.label}
				</button>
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

test('allows channel managers to open the create form', async () => {
	const user = userEvent.setup();
	render(<Index categories={[]} ensembles={[]} canManageCategories />);

	await user.click(screen.getByRole('button', { name: 'Add channel' }));

	expect(screen.getByText('Create channel form')).toBeInTheDocument();
});

test('hides the add action from members without channel management permission', () => {
	render(<Index categories={[]} ensembles={[]} canManageCategories={false} />);

	expect(screen.queryByRole('button', { name: 'Add channel' })).not.toBeInTheDocument();
});
