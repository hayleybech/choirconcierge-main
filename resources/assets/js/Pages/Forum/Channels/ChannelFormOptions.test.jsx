import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import Create from './Create';
import Edit from './Edit';

vi.mock('../CategoryForm', async () => {
	const React = await vi.importActual('react');

	return {
		default: ({ roles = [], voiceParts = [] }) =>
			React.createElement(
				React.Fragment,
				null,
				...roles.map(role => React.createElement('span', { key: role.id }, role.name)),
				...voiceParts.map(voicePart => React.createElement('span', { key: voicePart.id }, voicePart.title))
			),
	};
});

vi.mock('../../../components/PageHeader/PageHeader', async () => {
	const React = await vi.importActual('react');
	const Passthrough = ({ children }) => React.createElement('div', null, children);

	return {
		PageHeader: Passthrough,
		PageHeaderBreadcrumbs: Passthrough,
		PageHeaderContent: Passthrough,
		PageHeaderTitleRow: Passthrough,
		PageHeaderTitle: Passthrough,
	};
});

vi.mock('../../../components/PageTopBar', async () => {
	const React = await vi.importActual('react');
	const Passthrough = ({ children }) => React.createElement('div', null, children);

	return { default: Passthrough, PageTopNavigation: Passthrough };
});
vi.mock('../../../components/AppHead', () => ({ default: () => null }));
vi.mock('../../../components/Icon', () => ({ default: () => null }));
vi.mock('../../../hooks/useRoute', () => ({ default: () => ({ route: name => `/${name}` }) }));

const roles = [{ id: 1, name: 'Choir Role' }];
const voiceParts = [{ id: 2, title: 'Alto' }];

describe('channel form option props', () => {
	test('passes roles and voice parts to the create form', () => {
		render(<Create ensembles={[]} roles={roles} voiceParts={voiceParts} />);

		expect(screen.getByText('Choir Role')).toBeInTheDocument();
		expect(screen.getByText('Alto')).toBeInTheDocument();
	});

	test('passes roles and voice parts to the edit form', () => {
		render(<Edit category={{ id: 8, title: 'Announcements' }} ensembles={[]} roles={roles} voiceParts={voiceParts} />);

		expect(screen.getByText('Choir Role')).toBeInTheDocument();
		expect(screen.getByText('Alto')).toBeInTheDocument();
	});
});