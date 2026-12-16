import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { useForm, usePage } from '@inertiajs/react';
import { vi } from 'vitest';
import RiserStackForm from './RiserStackForm';

const { postSpy, putSpy } = vi.hoisted(() => ({ postSpy: vi.fn(), putSpy: vi.fn() }));

vi.mock('@inertiajs/react', () => ({ useForm: vi.fn(), usePage: vi.fn() }));
vi.mock('../../components/FormSection', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('section', null, children) };
});
vi.mock('../../components/inputs/Label', async () => {
	const React = await vi.importActual('react');
	return { default: ({ label }) => React.createElement('span', null, label) };
});
vi.mock('../../components/inputs/TextInput', () => ({ default: () => null }));
vi.mock('../../components/inputs/Error', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('div', null, children) };
});
vi.mock('../../components/inputs/Help', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('div', null, children) };
});
vi.mock('../../components/inputs/ButtonLinkV2', async () => {
	const React = await vi.importActual('react');
	return { default: ({ href, children }) => React.createElement('a', { href }, children) };
});
vi.mock('../../components/inputs/ButtonV2', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children, ...props }) => React.createElement('button', props, children) };
});
vi.mock('../../components/inputs/DetailToggle', async () => {
	const React = await vi.importActual('react');
	return { default: ({ label }) => React.createElement('div', null, label) };
});
vi.mock('../../components/inputs/CheckboxGroup', async () => {
	const React = await vi.importActual('react');
	return { default: ({ options }) => React.createElement('div', null, options.map(option => option.name).join(', ')) };
});
vi.mock('../../components/RiserStack/RiserStackEditor', async () => {
	const React = await vi.importActual('react');
	return { default: () => React.createElement('div', null, 'Riser stack editor') };
});
vi.mock('../../components/RiserStack/RiserStackHoldingArea', async () => {
	const React = await vi.importActual('react');
	return { default: () => React.createElement('div', null, 'Singer holding area') };
});
vi.mock('../../components/FormFooter', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('div', null, children) };
});
vi.mock('../../components/Form', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children, onSubmit }) => React.createElement('form', { onSubmit }, children) };
});
vi.mock('../../hooks/useRoute', () => ({ default: () => ({ route: name => `/${name.replace(/\./g, '/')}` }) }));
vi.mock('../../hooks/useMetricImperialPreference', () => ({ default: () => false }));

const renderRiserStackForm = () =>
	render(
		<RiserStackForm
			voiceParts={[]}
			singers={[]}
			ensembles={[{ id: 7, name: 'Choir A' }, { id: 8, name: 'Choir B' }]}
		/>,
	);

describe('RiserStackForm tabs', () => {
	beforeEach(() => {
		postSpy.mockReset();
		putSpy.mockReset();
		usePage.mockReturnValue({ props: { user: { id: 1 } } });
		useForm.mockImplementation(initialData => {
			const [data, setData] = React.useState(initialData);

			return {
				data,
				setData: (key, value) => setData(current => ({ ...current, [key]: value })),
				post: postSpy,
				put: putSpy,
				processing: false,
				errors: {},
			};
		});
	});

	it('groups the title and ensembles under Details and layout controls under Layout', () => {
		renderRiserStackForm();

		expect(screen.getByRole('tab', { name: 'Details' }).getAttribute('aria-selected')).toBe('true');
		expect(screen.getByRole('tabpanel', { name: 'Details' }).textContent).toContain('Riser Stack Title');
		expect(screen.getByRole('tabpanel', { name: 'Details' }).textContent).toContain('Choir A');
		expect(screen.queryByRole('tabpanel', { name: 'Layout' })).toBeNull();

		fireEvent.click(screen.getByRole('tab', { name: 'Layout' }));

		expect(screen.getByRole('tab', { name: 'Layout' }).getAttribute('aria-selected')).toBe('true');
		expect(screen.getByRole('tabpanel', { name: 'Layout' }).textContent).toContain('Rows');
		expect(screen.getByRole('tabpanel', { name: 'Layout' }).textContent).toContain('Riser stack editor');
		expect(screen.getByRole('tabpanel', { name: 'Layout' }).textContent).toContain('Singer holding area');
	});

	it('opens Layout when layout fields have validation errors', () => {
		postSpy.mockImplementation((_url, options) => options.onError({ rows: 'Invalid rows' }));
		const { container } = renderRiserStackForm();

		fireEvent.submit(container.querySelector('form'));

		expect(screen.getByRole('tab', { name: 'Layout' }).getAttribute('aria-selected')).toBe('true');
	});

	it('opens Details when ensemble fields have validation errors', () => {
		postSpy.mockImplementation((_url, options) => options.onError({ 'ensembles.0': 'Invalid ensemble' }));
		const { container } = renderRiserStackForm();

		fireEvent.click(screen.getByRole('tab', { name: 'Layout' }));
		fireEvent.submit(container.querySelector('form'));

		expect(screen.getByRole('tab', { name: 'Details' }).getAttribute('aria-selected')).toBe('true');
	});
});