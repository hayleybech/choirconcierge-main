import React from 'react';
import axios from 'axios';
import Create from './Channels/Create';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { useForm } from '@inertiajs/react';
import CategoryForm from './CategoryForm';

vi.mock('@inertiajs/react', () => ({ useForm: vi.fn() }));
vi.mock('axios', () => ({ default: { post: vi.fn() } }));
vi.mock('../../components/FormSection', async () => {
	const React = await vi.importActual('react');
	return {
		default: ({ title, children }) =>
			React.createElement('section', null, React.createElement('h2', null, title), children),
	};
});
vi.mock('../../components/Form', async () => {
	const React = await vi.importActual('react');
	return {
		default: ({ children, onSubmit, ...props }) => React.createElement('form', { onSubmit, ...props }, children),
	};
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
vi.mock('../../components/inputs/SingerSelect', async () => {
	const React = await vi.importActual('react');
	return {
		default: ({ ariaLabel, defaultValue, updateFn }) =>
			React.createElement(
				React.Fragment,
				null,
				React.createElement('input', {
					'aria-label': ariaLabel,
					'readOnly': true,
					'value': (defaultValue ?? []).map(option => option.name).join(', '),
				}),
				React.createElement('button', { type: 'button', onClick: () => updateFn([101]) }, `Choose ${ariaLabel}`)
			),
	};
});
vi.mock('../../hooks/useRoute', () => ({ default: () => ({ route: name => `/${name}` }) }));

describe('CategoryForm ensemble selection', () => {
	let postRequest;
	let putRequest;

	beforeEach(() => {
		vi.clearAllMocks();
		postRequest = vi.fn();
		putRequest = vi.fn();
		axios.post.mockResolvedValue({ data: [{ id: 101, name: 'Preview Singer' }] });
		useForm.mockImplementation(initialData => {
			const [data, setState] = React.useState(initialData);
			const setData = React.useCallback((field, value) => {
				setState(current => ({ ...current, [field]: value }));
			}, []);

			return { data, setData, post: postRequest, put: putRequest, processing: false, errors: {} };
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

		expect(
			screen.queryByRole('checkbox', { name: 'Available to all active choir members' })
		).not.toBeInTheDocument();
		expect(
			screen.getByText(
				'Optional: If selected, only active members in these ensembles who also match the targeting criteria can access this channel. With no ensembles selected, there is no ensemble restriction.'
			)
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

	test('organizes channel details and member settings into accessible tabs', () => {
		render(
			<CategoryForm
				ensembles={[
					{ id: 1, name: 'Sopranos' },
					{ id: 2, name: 'Altos' },
				]}
			/>
		);

		const aboutTab = screen.getByRole('tab', { name: 'About' });
		const membersTab = screen.getByRole('tab', { name: 'Members' });
		const aboutPanel = screen.getByRole('tabpanel', { name: 'About' });
		const membersPanel = screen.getByRole('tabpanel', { name: 'Members' });

		expect(aboutTab).toHaveAttribute('aria-selected', 'true');
		expect(within(aboutPanel).getByRole('textbox', { name: 'Channel name' })).toBeInTheDocument();
		expect(within(aboutPanel).getByRole('textbox', { name: 'Description' })).toBeInTheDocument();
		expect(within(membersPanel).getByText('Ensemble Filter')).toBeInTheDocument();
		expect(
			within(membersPanel)
				.getAllByRole('heading', { name: /Channel Moderators|Member Targeting|Member Preview/ })
				.map(heading => heading.textContent)
		).toEqual(['Channel Moderators', 'Member Targeting', 'Member Preview']);
		expect(
			within(within(membersPanel).getByRole('heading', { name: 'Member Targeting' }).closest('section')).getByRole(
				'heading',
				{ name: 'Member Preview' }
			)
		).toBeInTheDocument();

		fireEvent.click(membersTab);

		expect(membersTab).toHaveAttribute('aria-selected', 'true');
		expect(aboutTab).toHaveAttribute('aria-selected', 'false');
		expect(within(aboutPanel).getByRole('textbox', { name: 'Channel name' })).not.toBeRequired();
	});

	test('submits invalid data for inline server errors and returns to the invalid field tab', () => {
		const validationErrors = {
			title: 'The channel name field is required.',
			member_role_ids: 'Choose at least one role.',
		};
		useForm.mockImplementation(initialData => {
			const [data, setState] = React.useState(initialData);
			const setData = React.useCallback((field, value) => {
				setState(current => ({ ...current, [field]: value }));
			}, []);

			return { data, setData, post: postRequest, put: putRequest, processing: false, errors: validationErrors };
		});
		render(<CategoryForm ensembles={[]} roles={[]} />);

		const aboutTab = screen.getByRole('tab', { name: 'About' });
		const membersTab = screen.getByRole('tab', { name: 'Members' });
		const form = screen.getByRole('button', { name: 'Save' }).closest('form');

		fireEvent.click(membersTab);
		expect(form).toHaveAttribute('novalidate');
		fireEvent.submit(form);

		expect(postRequest).toHaveBeenCalledWith(
			'/forum.categories.store',
			expect.objectContaining({ onError: expect.any(Function) })
		);
		expect(screen.getByText(validationErrors.title)).toBeInTheDocument();
		expect(screen.getByText(validationErrors.member_role_ids)).toBeInTheDocument();

		act(() => postRequest.mock.calls[0][1].onError(validationErrors));

		expect(aboutTab).toHaveAttribute('aria-selected', 'true');
	});

	test('loads persisted singer role voice-part and moderator selections', () => {
		render(
			<CategoryForm
				category={{
					id: 8,
					title: 'Announcements',
					description: 'News for choir members.',
					ensembles: [{ id: 1, name: 'Sopranos' }],
					member_users: [{ id: 101, name: 'Selected Singer' }],
					member_roles: [{ id: 11, name: 'Announcements Role' }],
					member_voice_parts: [{ id: 21, title: 'Alto' }],
					moderators: [{ id: 202, name: 'Channel Moderator' }],
				}}
				ensembles={[
					{ id: 1, name: 'Sopranos' },
					{ id: 2, name: 'Altos' },
				]}
				roles={[{ id: 11, name: 'Announcements Role' }]}
				voiceParts={[{ id: 21, title: 'Alto' }]}
			/>
		);

		expect(screen.getByRole('checkbox', { name: 'Announcements Role' })).toBeChecked();
		expect(screen.getByRole('checkbox', { name: 'Alto' })).toBeChecked();
		expect(screen.getByRole('checkbox', { name: 'Sopranos' })).toBeChecked();
		expect(screen.getByLabelText('Specific singers')).toHaveValue('Selected Singer');
		expect(screen.getByLabelText('Channel moderators')).toHaveValue('Channel Moderator');
	});

	test('refreshes the member preview when singer, role, and ensemble selections change', async () => {
		render(
			<CategoryForm
				ensembles={[
					{ id: 1, name: 'Sopranos' },
					{ id: 2, name: 'Altos' },
				]}
				roles={[{ id: 11, name: 'Announcements Role' }]}
				voiceParts={[{ id: 21, title: 'Soprano Section' }]}
			/>
		);

		fireEvent.click(screen.getByRole('button', { name: 'Choose Specific singers' }));
		fireEvent.click(screen.getByRole('checkbox', { name: 'Announcements Role' }));
		fireEvent.click(screen.getByRole('checkbox', { name: 'Soprano Section' }));
		fireEvent.click(screen.getByRole('checkbox', { name: 'Sopranos' }));

		await waitFor(() =>
			expect(axios.post).toHaveBeenLastCalledWith(
				'/forum.categories.member-preview',
				expect.objectContaining({
					member_singer_ids: [101],
					member_role_ids: [11],
					member_voice_part_ids: [21],
					ensemble_ids: [1],
				})
			)
		);
		expect(await screen.findByText('Preview Singer')).toBeInTheDocument();
	});

	test('shows member avatars, voice-part tags, and role badges in the preview', async () => {
		axios.post.mockResolvedValueOnce({
			data: [
				{
					id: 101,
					name: 'Preview Singer',
					avatar_url: '/preview-singer.jpg',
					roles: [{ id: 11, name: 'Section Leader' }],
					voice_parts: [{ id: 21, title: 'Alto', colour: 'blue' }],
				},
			],
		});

		render(<CategoryForm ensembles={[]} />);

		expect(await screen.findByRole('img', { name: 'Preview Singer' })).toHaveAttribute(
			'src',
			'/preview-singer.jpg'
		);
		expect(screen.getByText('Alto')).toBeInTheDocument();
		expect(screen.getByText('Section Leader')).toBeInTheDocument();
		expect(
			screen
				.getAllByRole('heading', { name: /Member Preview|Channel Moderators/ })
				.map(heading => heading.textContent)
		).toEqual(['Channel Moderators', 'Member Preview']);
	});

	test('keeps moderators limited to specific singers', () => {
		render(
			<CategoryForm
				ensembles={[]}
				roles={[{ id: 11, name: 'Announcements Role' }]}
				voiceParts={[{ id: 21, title: 'Alto' }]}
			/>
		);

		const moderatorSection = screen.getByRole('heading', { name: 'Channel Moderators' }).closest('section');

		expect(within(moderatorSection).getByLabelText('Channel moderators')).toBeInTheDocument();
		expect(within(moderatorSection).queryByRole('checkbox')).not.toBeInTheDocument();
		expect(within(moderatorSection).queryByText('Roles')).not.toBeInTheDocument();
		expect(within(moderatorSection).queryByText('Voice Parts')).not.toBeInTheDocument();
	});
});
