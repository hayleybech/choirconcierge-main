import React from 'react';
import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import Create from './Create';
import Edit from './Edit';

vi.mock('../../Layouts/TenantLayout', () => ({ default: ({ children }) => children }));
vi.mock('../../components/PageHeader/PageHeader', async () => {
	const React = await vi.importActual('react');
	const renderChildren = ({ children }) => React.createElement('div', null, children);

	return {
		PageHeader: renderChildren,
		PageHeaderBreadcrumbs: () => null,
		PageHeaderContent: renderChildren,
		PageHeaderTitleRow: renderChildren,
		PageHeaderTitle: renderChildren,
	};
});
vi.mock('../../components/PageTopBar', async () => {
	const React = await vi.importActual('react');
	const renderChildren = ({ children }) => React.createElement('div', null, children);

	return { default: renderChildren, PageTopNavigation: renderChildren };
});
vi.mock('../../components/Icon', () => ({ default: () => null }));
vi.mock('../../components/AppHead', () => ({ default: () => null }));
vi.mock('../../hooks/useRoute', () => ({ default: () => ({ route: name => `/${name}` }) }));
vi.mock('./EventForm', async () => {
	const React = await vi.importActual('react');

	return {
		default: ({ roles = [], voiceParts = [] }) =>
			React.createElement('div', {
				'data-testid': 'event-form',
				'data-role-names': roles.map(role => role.name).join(','),
				'data-voice-part-titles': voiceParts.map(voicePart => voicePart.title).join(','),
			}),
	};
});

describe('Event page targeting options', () => {
	const roles = [{ id: 1, name: 'Section Leader' }];
	const voiceParts = [{ id: 2, title: 'Alto', colour: 'blue' }];

	it('passes roles and voice parts through the create page', () => {
		render(<Create types={[]} ensembles={[]} roles={roles} voiceParts={voiceParts} />);

		const eventForm = screen.getByTestId('event-form');

		expect(eventForm.getAttribute('data-role-names')).toBe('Section Leader');
		expect(eventForm.getAttribute('data-voice-part-titles')).toBe('Alto');
	});

	it('passes roles and voice parts through the edit page', () => {
		render(
			<Edit
				event={{ id: 1, title: 'Event' }}
				types={[]}
				mode="single"
				ensembles={[]}
				roles={roles}
				voiceParts={voiceParts}
			/>
		);

		const eventForm = screen.getByTestId('event-form');

		expect(eventForm.getAttribute('data-role-names')).toBe('Section Leader');
		expect(eventForm.getAttribute('data-voice-part-titles')).toBe('Alto');
	});
});
