import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useForm, usePage } from '@inertiajs/react';
import { vi } from 'vitest';
import EventForm from './EventForm';

const { axiosPostSpy } = vi.hoisted(() => ({ axiosPostSpy: vi.fn() }));

vi.mock('axios', () => ({ default: { post: axiosPostSpy } }));
vi.mock('@inertiajs/react', () => ({ useForm: vi.fn(), usePage: vi.fn() }));
vi.mock('../../components/FormSection', async () => {
	const React = await vi.importActual('react');

	return { default: ({ title, children }) => React.createElement('section', null, React.createElement('h2', null, title), children) };
});
vi.mock('../../components/inputs/CheckboxWithLabel', async () => {
	const React = await vi.importActual('react');

	return {
		default: ({ label, id, checked, onChange }) =>
			React.createElement(
				'label',
				{ htmlFor: id },
				label,
				React.createElement('input', { id, type: 'checkbox', checked: !!checked, onChange }),
			),
	};
});
vi.mock('../../components/inputs/Label', async () => {
	const React = await vi.importActual('react');
	return { default: ({ label }) => React.createElement('span', null, label) };
});
vi.mock('../../components/inputs/TextareaInput', async () => {
	const React = await vi.importActual('react');
	return { default: ({ name, value, updateFn }) => React.createElement('textarea', { name, value, onChange: event => updateFn(event.target.value) }) };
});
vi.mock('../../components/FormWrapper', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('div', null, children) };
});
vi.mock('../../components/Form', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children, onSubmit }) => React.createElement('form', { onSubmit }, children) };
});
vi.mock('../../components/FormFooter', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('div', null, children) };
});
vi.mock('../../components/inputs/TextInput', () => ({ default: () => null }));
vi.mock('../../components/inputs/Error', () => ({ default: () => null }));
vi.mock('../../components/inputs/CheckboxGroup', async () => {
	const React = await vi.importActual('react');

	return {
		default: ({ name, options, value = [], updateFn, renderOption }) =>
			React.createElement(
				'div',
				null,
				options.map(option =>
					React.createElement(
						'label',
						{ key: option.id },
						React.createElement('input', {
							type: 'checkbox',
							name,
							value: option.id,
							checked: value.includes(option.id),
							onChange: event =>
								updateFn(
									event.target.checked
										? [...value, option.id]
										: value.filter(id => id !== option.id)
								),
						}),
						renderOption ? renderOption(option) : option.name
					)
				)
			),
	};
});
vi.mock('../../components/inputs/RadioGroup', () => ({ default: () => null }));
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
vi.mock('../../components/inputs/LocationInput', () => ({ default: () => null }));
vi.mock('../../components/inputs/DateCalendarInput', () => ({ default: () => null }));
vi.mock('../../components/inputs/Time', () => ({ default: () => null }));
vi.mock('../../components/inputs/DetailToggle', () => ({ default: () => null }));
vi.mock('../../components/inputs/RichTextInput', () => ({ default: () => null }));
vi.mock('../../hooks/useRoute', () => ({ default: () => ({ route: name => `/${name.replace(/\./g, '/')}` }) }));
vi.mock('../../components/inputs/SingerSelect', async () => {
	const React = await vi.importActual('react');
	return {
		default: ({ ariaLabel, updateFn }) =>
			React.createElement('button', { type: 'button', onClick: () => updateFn([42]) }, `Select ${ariaLabel}`),
	};
});

	describe('EventForm notifications', () => {
	beforeEach(() => {
		axiosPostSpy.mockResolvedValue({ data: [] });
		usePage.mockReturnValue({ props: { tenant: { timezone_label: 'UTC' } } });
		useForm.mockImplementation(initialData => {
			const [data, setData] = React.useState(initialData);

			return {
				data,
				setData: (key, value) => setData(current => ({ ...current, [key]: value })),
				post: vi.fn(),
				put: vi.fn(),
				processing: false,
				errors: {},
				transform: vi.fn(),
			};
		});
	});

	it('shows a checked notification toggle that can be disabled on event creation', () => {
		render(<EventForm types={[]} ensembles={[]} />);
		const notificationToggle = screen.getByRole('checkbox', { name: 'Send "Event Created" notification to singers?' });

		expect(notificationToggle.checked).toBe(true);
		fireEvent.click(notificationToggle);
		expect(notificationToggle.checked).toBe(false);
		expect(screen.queryByText('Message (optional)')).toBeNull();
	});

	it('keeps the notification toggle and optional note on event updates', () => {
		render(
			<EventForm
				types={[]}
					ensembles={[]}
				event={{
					id: 1,
					title: 'Event',
					type: { id: 1 },
					location_name: '',
					location_place_id: '',
					location_icon: '',
					location_address: '',
					description: '',
					ensembles: [],
					is_repeating: false,
					start_date: '2026-10-24T18:00:00Z',
					end_date: '2026-10-24T20:00:00Z',
					call_time: '2026-10-24T17:30:00Z',
				}}
			/>,
		);

		fireEvent.click(screen.getByRole('checkbox', { name: 'Send "Event Updated" notification to singers?' }));

		expect(screen.getByText('Message (optional)')).toBeTruthy();
	});

	it('shows Details and Member Targeting tabs with event details kept in Details', () => {
		render(<EventForm types={[]} ensembles={[]} />);

		expect(screen.getByRole('tab', { name: 'Details' }).getAttribute('aria-selected')).toBe('true');
		expect(screen.getByRole('tab', { name: 'Member Targeting' }).getAttribute('aria-selected')).toBe('false');
		expect(screen.getByRole('tabpanel', { name: 'Details' }).className).not.toContain('hidden');
		expect(screen.getByRole('tabpanel', { name: 'Details' }).textContent).toContain('Notifications');
		expect(screen.getByRole('tabpanel', { name: 'Member Targeting' }).className).toContain('hidden');
	});

	it('previews event member targeting selections using the existing ensembles data key', async () => {
		render(
			<EventForm
				types={[]}
				ensembles={[
					{ id: 7, name: 'Choir A' },
					{ id: 8, name: 'Choir B' },
				]}
				roles={[{ id: 11, name: 'Admin' }]}
				voiceParts={[{ id: 22, title: 'Soprano', colour: 'blue' }]}
			/>
		);

		expect(screen.queryByText('Singer Statuses')).toBeNull();
		fireEvent.click(screen.getByRole('tab', { name: 'Member Targeting' }));
		fireEvent.click(screen.getByRole('button', { name: 'Select Specific singers' }));
		fireEvent.click(screen.getByRole('checkbox', { name: 'Choir A' }));
		fireEvent.click(screen.getByRole('checkbox', { name: 'Admin' }));
		fireEvent.click(screen.getByRole('checkbox', { name: 'Soprano' }));

		await waitFor(() => {
			expect(axiosPostSpy).toHaveBeenLastCalledWith('/member-targeting/preview', {
				audience_type: 'event_members',
				singer_ids: [42],
				role_ids: [11],
				voice_part_ids: [22],
				ensemble_ids: [7],
			});
		});
	});
});
