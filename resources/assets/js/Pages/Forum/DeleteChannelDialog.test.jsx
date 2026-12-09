import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { useForm } from '@inertiajs/react';
import DeleteChannelDialog from './DeleteChannelDialog';

const deleteRequest = vi.hoisted(() => vi.fn());

vi.mock('@inertiajs/react', () => ({ useForm: vi.fn() }));
vi.mock('../../components/Dialog', async () => {
	const React = await vi.importActual('react');
	return {
		default: ({ isOpen, title, okLabel, okDisabled, onOk, children }) =>
			isOpen
				? React.createElement(
						'div',
						{ role: 'dialog' },
						React.createElement('h1', null, title),
						children,
						React.createElement('button', { type: 'button', disabled: okDisabled, onClick: onOk }, okLabel)
				  )
				: null,
	};
});
vi.mock('../../hooks/useRoute', () => ({
	default: () => ({ route: (name, params) => `/${name}/${params.forum_category}` }),
}));

describe('DeleteChannelDialog', () => {
	beforeEach(() => {
		deleteRequest.mockClear();
		useForm.mockImplementation(initialData => {
			const [data, setState] = React.useState(initialData);
			const setData = React.useCallback((field, value) => {
				setState(current => ({ ...current, [field]: value }));
			}, []);

			return { data, setData, delete: deleteRequest, errors: {}, processing: false };
		});
	});

	test('requires the exact DELETE text before sending the delete request', () => {
		render(<DeleteChannelDialog category={{ id: 4, title: 'Announcements' }} setCategory={vi.fn()} />);

		const confirmation = screen.getByRole('textbox');
		const deleteButton = screen.getByRole('button', { name: 'Delete channel' });

		expect(screen.getByText('Type DELETE to confirm')).toBeInTheDocument();
		expect(deleteButton).toBeDisabled();
		fireEvent.change(confirmation, { target: { value: 'delete' } });
		expect(deleteButton).toBeDisabled();
		fireEvent.change(confirmation, { target: { value: 'DELETE' } });
		expect(deleteButton).toBeEnabled();
		fireEvent.click(deleteButton);

		expect(deleteRequest).toHaveBeenCalledWith(
			'/forum.categories.destroy/4',
			expect.objectContaining({ onSuccess: expect.any(Function) })
		);
	});
});