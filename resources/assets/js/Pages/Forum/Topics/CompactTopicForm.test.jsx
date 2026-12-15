import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { useForm } from '@inertiajs/react';
import CompactTopicForm from './CompactTopicForm';

vi.mock('@inertiajs/react', () => ({ useForm: vi.fn() }));
vi.mock('react-select', async () => {
	const React = await vi.importActual('react');
	return {
		default: ({ options = [], value, onChange, inputId, isClearable, formatOptionLabel, isSearchable, styles, ...props }) =>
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
vi.mock('../../../components/inputs/ButtonV2', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children, ...props }) => React.createElement('button', props, children) };
});
vi.mock('../../../components/inputs/Error', async () => {
	const React = await vi.importActual('react');
	return { default: ({ children }) => React.createElement('div', null, children) };
});
vi.mock('../../../components/inputs/Label', async () => {
	const React = await vi.importActual('react');
	return { default: ({ label }) => React.createElement('label', null, label) };
});
vi.mock('../../../components/inputs/TextInput', async () => {
	const React = await vi.importActual('react');
	return {
		default: ({ name, value, updateFn, hasErrors, ...props }) =>
			React.createElement('input', {
				...props,
				name,
				value,
				onChange: event => updateFn(event.target.value),
			}),
	};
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
vi.mock('../ChannelName', () => ({ default: ({ name }) => <span>{name}</span> }));

describe('CompactTopicForm', () => {
	beforeEach(() => {
		useForm.mockImplementation(initialData => ({
			data: initialData,
			setData: vi.fn(),
			post: vi.fn(),
			processing: false,
			errors: {},
		}));
	});

	test('posts a compact thread attached to the viewed item', () => {
		const post = vi.fn();
		useForm.mockImplementation(initialData => ({
			data: { ...initialData, selectedCategoryId: 8 },
			setData: vi.fn(),
			post,
			processing: false,
			errors: {},
		}));

		render(
			<CompactTopicForm
				topicCategories={[{ id: 8, title: 'Announcements' }]}
				fixedAttachable={{ id: 31, type: 'event', title: 'Winter Concert' }}
				mentionableSingersByCategory={{
					8: [{ id: 42, name: 'Avery Singer' }],
					9: [{ id: 99, name: 'Other Channel Singer' }],
				}}
			/>
		);

		expect(screen.queryByLabelText('Attach Song/Event')).not.toBeInTheDocument();
		expect(screen.getByRole('combobox', { name: 'Channel' })).toBeInTheDocument();
		expect(screen.getByTestId('rich-text-input')).toHaveAttribute('data-compact', 'true');
		expect(screen.getByTestId('rich-text-input')).toHaveAttribute('data-mentionable-singers', '42');
		expect(useForm).toHaveBeenCalledWith({
			title: '',
			body: '',
			attachable_type: 'event',
			attachable_id: 31,
			selectedCategoryId: '',
		});

		fireEvent.submit(screen.getByRole('button', { name: 'Post thread' }).closest('form'));

		expect(post).toHaveBeenCalledWith('/forum.categories.topics.store/8');
	});

	test('allows a selected channel to be cleared', () => {
		const setData = vi.fn();
		useForm.mockImplementation(initialData => ({
			data: { ...initialData, selectedCategoryId: 8 },
			setData,
			post: vi.fn(),
			processing: false,
			errors: {},
		}));

		render(<CompactTopicForm topicCategories={[{ id: 8, title: 'Announcements' }]} />);
		fireEvent.click(screen.getByRole('button', { name: 'Clear channel' }));

		expect(setData).toHaveBeenCalledWith('selectedCategoryId', '');
	});

	test('shows the fixed channel without a selector', () => {
		render(
			<CompactTopicForm
				category={{ id: 8, title: 'Announcements' }}
				topicCategories={[{ id: 8, title: 'Announcements' }]}
				fixedAttachable={{ id: 31, type: 'song', title: 'Winter Song' }}
			/>
		);

		expect(screen.getByText('Announcements')).toBeInTheDocument();
		expect(screen.queryByRole('combobox', { name: 'Channel' })).not.toBeInTheDocument();
	});
});
