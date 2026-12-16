import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Create from './Create';
import Edit from './Edit';

vi.mock('../../Layouts/TenantLayout', () => ({ default: ({ children }) => children }));
vi.mock('../../components/PageHeader/PageHeader', async () => {
	const React = await vi.importActual('react');
	const Section = ({ children }) => React.createElement('div', null, children);

	return {
		PageHeader: Section,
		PageHeaderBreadcrumbs: () => null,
		PageHeaderContent: Section,
		PageHeaderTitleRow: Section,
		PageHeaderTitle: Section,
	};
});
vi.mock('../../components/PageTopBar', async () => {
	const React = await vi.importActual('react');

	return {
		default: ({ children }) => React.createElement('div', null, children),
		PageTopNavigation: () => null,
	};
});
vi.mock('../../components/Icon', () => ({ default: () => null }));
vi.mock('../../components/AppHead', () => ({ default: () => null }));
vi.mock('../../hooks/useRoute', () => ({ default: () => ({ route: name => name }) }));
vi.mock('./RiserStackForm', async () => {
	const React = await vi.importActual('react');

	return {
		default: props =>
			React.createElement('output', { 'data-testid': 'riser-stack-form-props' }, JSON.stringify(props)),
	};
});

const getFormProps = () => JSON.parse(screen.getByTestId('riser-stack-form-props').textContent);

describe('RiserStack create and edit page props', () => {
	const props = {
		voiceParts: [],
		singers: [{ id: 1, enrolments: [{ ensemble_id: 7 }] }],
		ensembles: [{ id: 7, name: 'Choir A' }, { id: 8, name: 'Choir B' }],
		roles: [{ id: 11, name: 'Admin' }],
	};

	it('passes roles and ensemble data to the create form', () => {
		render(<Create {...props} />);

		expect(getFormProps()).toMatchObject({
			roles: props.roles,
			ensembles: props.ensembles,
			singers: props.singers,
		});
	});

	it('passes roles and ensemble data to the edit form', () => {
		render(<Edit {...props} stack={{ id: 1, title: 'Riser Stack' }} />);

		expect(getFormProps()).toMatchObject({
			roles: props.roles,
			ensembles: props.ensembles,
			singers: props.singers,
		});
	});
});