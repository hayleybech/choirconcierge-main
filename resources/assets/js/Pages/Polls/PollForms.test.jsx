import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useForm } from '@inertiajs/react';
import { vi } from 'vitest';
import Create from './Create';
import Edit from './Edit';

const { axiosPostSpy } = vi.hoisted(() => ({ axiosPostSpy: vi.fn() }));

vi.mock('axios', () => ({ default: { post: axiosPostSpy } }));

vi.mock('@inertiajs/react', async () => {
	const React = await vi.importActual('react');
	return {
		useForm: vi.fn(),
		Link: ({ children, ...props }) => React.createElement('a', props, children),
	};
});

vi.mock('../../Layouts/TenantLayout', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('div', null, children) };
});
vi.mock('../../components/AppHead', () => ({ default: () => null }));
vi.mock('../../components/PageTopBar', async () => {
	const React = await vi.importActual('react');

	return {
		__esModule: true,
		default: ({ children }) => React.createElement('div', null, children),
		PageTopNavigation: () => null,
	};
});
vi.mock('../../components/PageHeader/PageHeader', async () => {
	const React = await vi.importActual('react');
	const Container = ({ children }) => React.createElement('div', null, children);

	return {
		PageHeader: Container,
		PageHeaderBreadcrumbs: () => null,
		PageHeaderContent: Container,
		PageHeaderTitleRow: Container,
		PageHeaderTitle: Container,
	};
});
vi.mock('../../hooks/useRoute', () => ({ default: () => ({ route: name => `/${name.replace(/\./g, '/')}` }) }));
vi.mock('../../components/FormWrapper', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('div', null, children) };
});
vi.mock('../../components/Form', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children, onSubmit }) => React.createElement('form', { onSubmit }, children) };
});
vi.mock('../../components/FormSection', async () => {
	const React = await vi.importActual('react');
	return {
		default: ({ title, children }) =>
			React.createElement('section', null, React.createElement('h2', null, title), children),
	};
});
vi.mock('../../components/inputs/TextInput', () => ({ default: () => null }));
vi.mock('../../components/inputs/Label', async () => {
	const React = await vi.importActual('react');

	return {
		default: ({ label, children }) => React.createElement('label', null, label ?? children),
	};
});
vi.mock('../../components/inputs/CheckboxWithLabel', async () => {
	const React = await vi.importActual('react');

	return {
		default: ({ label, id, checked, onChange, disabled }) =>
			React.createElement(
				'label',
				{ htmlFor: id },
				label,
				React.createElement('input', { id, type: 'checkbox', checked: !!checked, onChange, disabled })
			),
	};
});
vi.mock('../../components/inputs/DateCalendarInput', () => ({ default: () => null }));
vi.mock('../../components/inputs/Time', () => ({ default: () => null }));
vi.mock('../../components/inputs/Help', () => ({ default: () => null }));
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
									event.target.checked ? [...value, option.id] : value.filter(id => id !== option.id)
								),
						}),
						renderOption ? renderOption(option) : option.name
					)
				)
			),
	};
});
vi.mock('../../components/inputs/RichTextInput', () => ({ default: () => null }));
vi.mock('../../components/Icon', () => ({ default: () => null }));
vi.mock('../../components/inputs/SingerSelect', async () => {
	const React = await vi.importActual('react');
	return {
		default: ({ ariaLabel, updateFn }) =>
			React.createElement('button', { type: 'button', onClick: () => updateFn([42]) }, `Select ${ariaLabel}`),
	};
});

describe('Poll forms', () => {
	beforeEach(() => {
		axiosPostSpy.mockResolvedValue({ data: [] });
		useForm.mockImplementation(initialData => {
			const [data, setFormData] = React.useState(initialData);

			return {
				data,
				setData: (key, value) => setFormData(previousData => ({ ...previousData, [key]: value })),
				post: vi.fn(),
				processing: false,
				errors: {},
				transform: vi.fn(),
			};
		});
	});

	it.each([
		['create', <Create ensembles={[]} />],
		[
			'update',
			<Edit
				poll={{
					id: 1,
					title: 'Poll',
					description: '',
					can_vote_multiple: false,
					close_at: null,
					options: [],
					ensembles: [],
				}}
				ensembles={[]}
			/>,
		],
	])('provides a cancel link at the bottom of the %s form', (_formType, form) => {
		render(form);

		expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe('/polls/index');
	});

	it('does not expose notification controls on poll creation', () => {
		render(<Create ensembles={[]} />);

		expect(screen.queryByRole('checkbox', { name: 'Send notification to singers?' })).toBeNull();
		expect(screen.queryByText('Message (optional)')).toBeNull();
	});

	it('lets poll creators choose anonymous voting', () => {
		render(<Create ensembles={[]} />);

		expect(screen.getByRole('checkbox', { name: 'Anonymous voting' })).not.toBeNull();
	});

	it('shows anonymous voting as enabled and unchangeable for anonymous polls', () => {
		render(
			<Edit
				poll={{
					id: 1,
					title: 'Anonymous poll',
					description: '',
					can_vote_multiple: false,
					is_anonymous: true,
					close_at: null,
					options: [],
					ensembles: [],
				}}
				ensembles={[]}
			/>
		);

		const anonymousVoting = screen.getByRole('checkbox', { name: 'Anonymous voting' });

		expect(anonymousVoting.checked).toBe(true);
		expect(anonymousVoting.disabled).toBe(true);
	});

	it('includes option IDs in poll edit form data', () => {
		render(
			<Edit
				poll={{
					id: 1,
					title: 'Poll',
					description: '',
					can_vote_multiple: false,
					close_at: null,
					options: [{ id: 42, label: 'Blue' }],
					ensembles: [],
				}}
				ensembles={[]}
			/>
		);

		expect(useForm).toHaveBeenCalledWith(
			expect.objectContaining({
				options: ['Blue'],
				option_ids: [42],
			})
		);
	});

	it.each([
		['create', <Create ensembles={[]} />],
		[
			'edit',
			<Edit
				poll={{
					id: 1,
					title: 'Poll',
					description: '',
					can_vote_multiple: false,
					close_at: null,
					options: [],
					ensembles: [],
				}}
				ensembles={[]}
			/>,
		],
	])('shows Details and Member Targeting tabs on poll %s', (_formType, form) => {
		render(form);

		expect(screen.getByRole('tab', { name: 'Details' }).getAttribute('aria-selected')).toBe('true');
		expect(screen.getByRole('tab', { name: 'Member Targeting' }).getAttribute('aria-selected')).toBe('false');
		expect(screen.getByRole('tabpanel', { name: 'Details' }).className).not.toContain('hidden');
		expect(screen.queryByRole('tabpanel', { name: 'Member Targeting' })).toBeNull();

		fireEvent.click(screen.getByRole('tab', { name: 'Member Targeting' }));
		expect(screen.getByRole('tabpanel', { name: 'Member Targeting' })).toBeTruthy();
	});

	it.each([
		['create', <Create ensembles={[]} />],
		[
			'edit',
			<Edit
				poll={{
					id: 1,
					title: 'Poll',
					description: '',
					can_vote_multiple: false,
					close_at: null,
					options: [],
					ensembles: [],
				}}
				ensembles={[]}
			/>,
		],
	])('places the deadline below the description on poll %s', (_formType, form) => {
		render(form);

		const detailsContent = screen.getByRole('tabpanel', { name: 'Details' }).textContent;

		expect(detailsContent.indexOf('Description')).toBeLessThan(detailsContent.indexOf('Deadline (optional)'));
		expect(detailsContent.indexOf('Deadline (optional)')).toBeLessThan(
			detailsContent.indexOf('Allow multiple selections')
		);
	});

	it('previews poll member targeting selections', async () => {
		render(
			<Create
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
				audience_type: 'poll_members',
				singer_ids: [42],
				role_ids: [11],
				voice_part_ids: [22],
				ensemble_ids: [7],
			});
		});
	});
});
