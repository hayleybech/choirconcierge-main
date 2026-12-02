import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { useForm } from '@inertiajs/react';
import CategoryForm from './CategoryForm';

vi.mock('@inertiajs/react', () => ({ useForm: vi.fn() }));
vi.mock('../../components/FormSection', async () => {
	const React = await vi.importActual('react');
	return {
		default: ({ title, children }) =>
			React.createElement('section', null, React.createElement('h2', null, title), children),
	};
});
vi.mock('../../components/Form', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children, onSubmit }) => React.createElement('form', { onSubmit }, children) };
});
vi.mock('../../components/FormWrapper', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('div', null, children) };
});
vi.mock('../../components/FormFooter', async () => {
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
vi.mock('../../hooks/useRoute', () => ({ default: () => ({ route: name => `/${name}` }) }));

describe('CategoryForm ensemble selection', () => {
	beforeEach(() => {
		useForm.mockImplementation(initialData => {
			const [data, setState] = React.useState(initialData);
			const setData = React.useCallback((field, value) => {
				setState(current => ({ ...current, [field]: value }));
			}, []);

			return { data, setData, post: vi.fn(), put: vi.fn(), processing: false, errors: {} };
		});
	});

test('uses an empty ensemble selection to make a channel available to all active choir members', () => {
		render(
			<CategoryForm
				ensembles={[
					{ id: 1, name: 'Sopranos' },
					{ id: 2, name: 'Altos' },
				]}
			/>
		);

		expect(screen.queryByRole('checkbox', { name: 'Available to all active choir members' })).not.toBeInTheDocument();
		expect(
			screen.getByText('Select ensembles to restrict this channel. With no ensembles selected, it is available to all active choir members.')
		).toBeInTheDocument();

		const sopranoCheckbox = screen.getByRole('checkbox', { name: 'Sopranos' });

		expect(sopranoCheckbox).toBeEnabled();
		fireEvent.click(sopranoCheckbox);
		expect(sopranoCheckbox).toBeChecked();
		fireEvent.click(sopranoCheckbox);
		expect(sopranoCheckbox).not.toBeChecked();
		expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
	});

	test('allows channel managers to edit a channel description', () => {
		render(
			<CategoryForm
				category={{ id: 8, title: 'Announcements', description: 'News for choir members.' }}
				ensembles={[]}
			/>
		);

		const description = screen.getByRole('textbox', { name: 'Description' });

		expect(description).toHaveValue('News for choir members.');
		fireEvent.change(description, { target: { value: 'Updated channel description.' } });
		expect(description).toHaveValue('Updated channel description.');
	});
});