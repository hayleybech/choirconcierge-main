import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import CategoryForm from './CategoryForm';

const { putSpy } = vi.hoisted(() => ({ putSpy: vi.fn() }));

vi.mock('@inertiajs/react', async () => {
	const { createElement, forwardRef, useState } = await vi.importActual('react');

	return {
		usePage: vi.fn(() => ({ props: {} })),
		Link: forwardRef(({ children, ...props }, ref) => createElement('a', { ref, ...props }, children)),
		useForm: initialData => {
			const [data, setFormData] = useState(initialData);

			return {
				data,
				setData: (key, value) => setFormData(previousData => ({ ...previousData, [key]: value })),
				post: vi.fn(),
				put: url => putSpy(url, data),
				processing: false,
				errors: {},
			};
		},
	};
});

vi.mock('../../components/inputs/ColourPicker', () => ({
	default: ({ value, updateFn }) => (
		<button type="button" onClick={() => updateFn('teal')}>
			Selected colour: {value}
		</button>
	),
}));

vi.mock('axios', () => ({
	default: { post: vi.fn().mockResolvedValue({ data: [] }) },
}));

vi.mock('../../hooks/useRoute', () => ({
	default: () => ({ route: name => `/${name}` }),
}));

test('submits the selected channel colour when editing', () => {
	const category = {
		id: 5,
		title: 'Announcements',
		colour: 'rose',
		ensembles: [],
		member_users: [],
		member_roles: [],
		member_voice_parts: [],
		moderators: [],
	};
	render(<CategoryForm category={category} ensembles={[]} />);

	fireEvent.click(screen.getByRole('button', { name: 'Selected colour: rose' }));
	fireEvent.click(screen.getByRole('button', { name: 'Save' }));

	expect(putSpy).toHaveBeenCalledTimes(1);
	expect(putSpy.mock.calls[0][1].colour).toBe('teal');
});

test('opens the Members tab when requested in the query string', () => {
	const originalUrl = window.location.href;
	window.history.replaceState({}, '', '/?tab=members');

	render(<CategoryForm category={{ id: 5, title: 'Announcements' }} ensembles={[]} />);

	expect(screen.getByRole('tab', { name: 'Members' }).getAttribute('aria-selected')).toBe('true');
	expect(screen.getByRole('tabpanel', { name: 'Members' }).className).not.toContain('md:hidden');

	window.history.replaceState({}, '', originalUrl);
});
