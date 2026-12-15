import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { useForm } from '@inertiajs/react';
import axios from 'axios';
import TopicForm from './TopicForm';

vi.mock('@inertiajs/react', () => ({ useForm: vi.fn() }));
vi.mock('axios', () => ({ default: { get: vi.fn() } }));
vi.mock('react-select', async () => {
	const React = await vi.importActual('react');

	return {
		default: ({
			options = [],
			value,
			onChange,
			inputId,
			isClearable,
			formatOptionLabel,
			isSearchable,
			styles,
			...props
		}) =>
			React.createElement(
				'div',
				null,
				React.createElement(
					'select',
					{
						...props,
						id: inputId,
						value: value?.value ?? '',
						onChange: event =>
							onChange(options.find(option => String(option.value) === event.target.value) ?? null),
					},
					[
						React.createElement('option', { key: '', value: '' }, 'Select a channel'),
						...options.map(option =>
							React.createElement('option', { key: option.value, value: option.value }, option.label)
						),
					]
				),
				isClearable &&
					value &&
					React.createElement(
						'button',
						{ type: 'button', 'aria-label': 'Clear channel', onClick: () => onChange(null) },
						'Clear channel'
					)
			),
	};
});
vi.mock('../../../components/FormSection', async () => {
	const React = await vi.importActual('react');
	return {
		default: ({ title, children }) =>
			React.createElement('section', null, React.createElement('h2', null, title), children),
	};
});
vi.mock('../../../components/Form', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children, onSubmit }) => React.createElement('form', { onSubmit }, children) };
});
vi.mock('../../../components/FormWrapper', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('div', null, children) };
});
vi.mock('../../../components/FormFooter', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('div', null, children) };
});
vi.mock('../../../components/inputs/ButtonLinkV2', async () => {
	const React = await vi.importActual('react');
	return { default: ({ href, children }) => React.createElement('a', { href }, children) };
});
vi.mock('../../../components/inputs/ButtonV2', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children, ...props }) => React.createElement('button', props, children) };
});
vi.mock('../../../components/inputs/RichTextInput', async () => {
	const React = await vi.importActual('react');
	return {
		default: ({ mentionableSingers = [], id, ariaLabel, compact = false }) =>
			React.createElement('div', {
				'data-testid': 'rich-text-input',
				'data-mentionable-singers': mentionableSingers.map(singer => singer.id).join(','),
				'data-compact': compact,
				id,
				'aria-label': ariaLabel,
			}),
	};
});
vi.mock('../../../hooks/useRoute', () => ({
	default: () => ({
		route: (name, params) => `/${name}${params?.forum_category ? `/${params.forum_category}` : ''}`,
	}),
}));

describe('TopicForm editing', () => {
	beforeEach(() => {
		useForm.mockImplementation(initialData => ({
			data: initialData,
			setData: vi.fn(),
			post: vi.fn(),
			put: vi.fn(),
			processing: false,
			errors: {},
		}));
	});

	test('uses the rich text input and a concise save label', () => {
		render(
			<TopicForm
				topicCategories={[]}
				category={{ id: 8, title: 'Announcements' }}
				topic={{ id: 12, title: 'Rehearsal plans', body: '<p>Agenda</p>' }}
				mentionableSingers={[{ id: 42, name: 'Avery Singer', avatar_url: '/avery.jpg' }]}
			/>
		);

		expect(screen.getByTestId('rich-text-input')).toBeInTheDocument();
		expect(screen.getByTestId('rich-text-input').getAttribute('data-mentionable-singers')).toBe('42');
		expect(screen.getByTestId('rich-text-input')).toHaveAttribute('id', 'body');
		expect(screen.getByTestId('rich-text-input')).toHaveAttribute('aria-label', 'Message');
		expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Save thread' })).not.toBeInTheDocument();
	});

	test('preselects the attached item when editing a topic', () => {
		render(
			<TopicForm
				topicCategories={[]}
				category={{ id: 8, title: 'Announcements' }}
				topic={{
					id: 12,
					title: 'Concert discussion',
					body: '<p>Agenda</p>',
					attachable: { id: 31, type: 'event', title: 'Winter Concert' },
				}}
			/>
		);

		expect(screen.getByLabelText('Attach Song/Event')).toBeInTheDocument();
		expect(screen.getByText('Winter Concert')).toBeInTheDocument();
		expect(useForm).toHaveBeenCalledWith(expect.objectContaining({ attachable_type: 'event', attachable_id: 31 }));
	});

	test('stores the selected item type and ID in the topic form', async () => {
		const setData = vi.fn();
		const event = { id: 31, type: 'event', title: 'Winter Concert' };
		useForm.mockImplementation(initialData => ({
			data: initialData,
			setData,
			post: vi.fn(),
			put: vi.fn(),
			processing: false,
			errors: {},
		}));
		axios.get.mockResolvedValue({ data: [event] });
		render(<TopicForm category={{ id: 8, title: 'Announcements' }} />);

		const input = screen.getByRole('combobox', { name: 'Attach Song/Event' });
		fireEvent.change(input, { target: { value: 'Winter Concert' } });
		fireEvent.click(await screen.findByRole('option', { name: /Winter Concert/ }));

		await waitFor(() => expect(setData).toHaveBeenNthCalledWith(1, 'attachable_type', 'event'));
		expect(setData).toHaveBeenNthCalledWith(2, 'attachable_id', 31);
	});

	test('starts global thread creation without a selected channel', () => {
		render(<TopicForm topicCategories={[{ id: 8, title: 'Announcements' }]} />);

		expect(screen.getByLabelText('Channel')).toBeInTheDocument();
		expect(screen.getByRole('combobox', { name: 'Channel' })).toHaveValue('');
		expect(useForm).toHaveBeenCalledWith(expect.objectContaining({ selectedCategoryId: '' }));
	});

	test('allows a selected channel to be cleared', () => {
		const setData = vi.fn();
		useForm.mockImplementation(initialData => ({
			data: { ...initialData, selectedCategoryId: 8 },
			setData,
			post: vi.fn(),
			put: vi.fn(),
			processing: false,
			errors: {},
		}));
		render(<TopicForm topicCategories={[{ id: 8, title: 'Announcements' }]} />);

		fireEvent.click(screen.getByRole('button', { name: 'Clear channel' }));

		expect(setData).toHaveBeenCalledWith('selectedCategoryId', '');
	});

	test('uses only the selected channel mention suggestions for global creation', () => {
		useForm.mockImplementation(initialData => ({
			data: { ...initialData, selectedCategoryId: 8 },
			setData: vi.fn(),
			post: vi.fn(),
			put: vi.fn(),
			processing: false,
			errors: {},
		}));
		render(
			<TopicForm
				topicCategories={[
					{ id: 8, title: 'Announcements' },
					{ id: 9, title: 'Rehearsals' },
				]}
				mentionableSingersByCategory={{
					8: [{ id: 42, name: 'Avery Singer', avatar_url: '/avery.jpg' }],
					9: [{ id: 99, name: 'Other Channel Singer', avatar_url: '/other.jpg' }],
				}}
			/>
		);

		expect(screen.getByTestId('rich-text-input')).toHaveAttribute('data-mentionable-singers', '42');
	});

	test('shows the fixed channel name instead of a selector for channel-specific creation', () => {
		render(
			<TopicForm
				topicCategories={[{ id: 8, title: 'Announcements' }]}
				category={{ id: 8, title: 'Announcements' }}
			/>
		);

		expect(screen.queryByLabelText('Channel')).not.toBeInTheDocument();
		expect(screen.getByText('Announcements')).toBeInTheDocument();
	});

	test('posts a globally created thread to the selected channel route', () => {
		const post = vi.fn();
		useForm.mockImplementation(initialData => ({
			data: { ...initialData, selectedCategoryId: 8 },
			setData: vi.fn(),
			post,
			put: vi.fn(),
			processing: false,
			errors: {},
		}));
		render(<TopicForm topicCategories={[{ id: 8, title: 'Announcements' }]} />);

		fireEvent.submit(screen.getByRole('button', { name: 'Post thread' }).closest('form'));

		expect(post).toHaveBeenCalledWith('/forum.categories.topics.store/8');
	});
});
