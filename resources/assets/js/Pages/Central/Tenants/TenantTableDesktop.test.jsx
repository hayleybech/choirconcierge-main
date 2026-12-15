import React from 'react';
import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import TenantTableDesktop from './TenantTableDesktop';

vi.mock('@inertiajs/react', () => ({
	Link: ({ children, href }) => <a href={href}>{children}</a>,
}));
vi.mock('../../../components/DateTag', () => ({ default: () => null }));
vi.mock('../../../components/DomainTag', () => ({ default: ({ children }) => <span>{children}</span> }));
vi.mock('../../../components/Icon', () => ({ default: ({ icon }) => <span aria-hidden="true">{icon}</span> }));
vi.mock('../../../components/Pagination', () => ({ default: () => null }));
vi.mock('../../../components/Table/Table', () => ({
	default: ({ children }) => <table>{children}</table>,
	TableCell: ({ children }) => <td>{children}</td>,
	THead: ({ children }) => <thead>{children}</thead>,
	TBody: ({ children }) => <tbody>{children}</tbody>,
	TableHeading: ({ children }) => <th>{children}</th>,
}));
vi.mock('../../../components/Table/TableHeadingSort', () => ({ default: ({ children }) => children }));
vi.mock('../../../components/inputs/ButtonLinkV2', () => ({
	default: ({ children, href }) => <a href={href}>{children}</a>,
}));
vi.mock('../../../hooks/useRoute', () => ({
	default: () => ({ route: (name, { tenant } = {}) => `/tenant/${tenant.id}` }),
}));
vi.mock('./BillingTag', () => ({ default: () => null }));

test('only shows Open for tenants whose setup is complete', () => {
	render(
		<TenantTableDesktop
			tenants={[
				{ id: 'pending', name: 'Pending Choir', setup_done: false, domains: [] },
				{ id: 'ready', name: 'Ready Choir', setup_done: true, domains: [] },
			]}
			sortFilterForm={{}}
			pagination={{}}
		/>,
	);

	expect(screen.getAllByRole('link', { name: 'Open' })).toHaveLength(1);
	expect(screen.getByRole('link', { name: 'Open' }).getAttribute('href')).toBe('/tenant/ready');
});
