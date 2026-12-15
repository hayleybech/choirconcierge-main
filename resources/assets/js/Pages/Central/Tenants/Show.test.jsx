import React from 'react';
import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import Show from './Show';

vi.mock('@inertiajs/react', () => ({
	router: { put: vi.fn() },
	usePage: () => ({ props: { can: { list_tenants: false } } }),
}));

vi.mock('../../../components/ActionMenu/ActionMenuItem', () => ({ default: () => null }));
vi.mock('../../../components/AppHead', () => ({ default: () => null }));
vi.mock('../../../components/Badge', () => ({ default: ({ children }) => <span>{children}</span> }));
vi.mock('./BillingTag', () => ({ default: () => null }));
vi.mock('../../../components/DateTag', () => ({ default: () => null }));
vi.mock('../../../components/DomainTag', () => ({ default: ({ children }) => <span>{children}</span> }));
vi.mock('../../../components/Icon', () => ({ default: ({ icon }) => <span aria-hidden="true">{icon}</span> }));
vi.mock('../../../components/PageHeader/PageHeader', () => ({
	PageHeader: ({ children }) => <header>{children}</header>,
	PageHeaderActions: ({ children }) => <div>{children}</div>,
	PageHeaderBreadcrumbs: () => null,
	PageHeaderContent: ({ children }) => <div>{children}</div>,
	PageHeaderMeta: ({ children }) => <div>{children}</div>,
	PageHeaderTitle: ({ children }) => <h1>{children}</h1>,
	PageHeaderTitleRow: ({ children }) => <div>{children}</div>,
}));
vi.mock('../../../components/PageTopBar', () => ({
	__esModule: true,
	default: ({ children }) => <div>{children}</div>,
	PageActionsMenu: ({ children }) => <div>{children}</div>,
	PageTopNavigation: ({ children }) => <div>{children}</div>,
}));
vi.mock('../../../components/SectionLayout', () => ({ default: () => null }));
vi.mock('../../../components/SimplePanel', () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock('../../../components/inputs/ButtonV2', () => ({
	default: ({ children, href }) => (href ? <a href={href}>{children}</a> : <button>{children}</button>),
}));
vi.mock('../../../hooks/useRoute', () => ({
	default: () => ({
		route: (name, { tenant } = {}) => (name === 'dash' ? `/tenant/${tenant.id}` : `/${name}`),
	}),
}));

const createTenant = (setupDone = false) => ({
	id: 'active-choir',
	name: 'Active Choir',
	setup_done: setupDone,
	had_demo: true,
	timezone: 'UTC',
	created_at: '2030-01-01',
	domains: [],
	billing_status: {
		valid: true,
		hasExpiredTrial: false,
		activeUserQuota: { activeUserCount: 1, quota: 25 },
		onTrial: false,
	},
});

describe('Central/Tenants/Show', () => {
	it('hides the Open action while tenant setup is pending', () => {
		render(<Show tenant={createTenant()} inbox_enabled={false} forum_enabled={false} />);

		expect(screen.queryByRole('link', { name: /Open/ })).toBeNull();
		expect(screen.getByText('Setup Pending - Come back later')).toBeTruthy();
	});

	it('shows the Open action once tenant setup is complete', () => {
		render(<Show tenant={createTenant(true)} inbox_enabled={false} forum_enabled={false} />);

		expect(screen.getByRole('link', { name: /Open/ }).getAttribute('href')).toBe('/tenant/active-choir');
	});
});
