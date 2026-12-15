import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import FolderForm from './FolderForm';

const { axiosPostSpy } = vi.hoisted(() => ({ axiosPostSpy: vi.fn() }));

vi.mock('@inertiajs/react', async () => {
	const { createElement, forwardRef, useState } = await vi.importActual('react');

	return {
		usePage: vi.fn(() => ({ props: { tenant: { host: 'choir.test' } } })),
		Link: forwardRef(({ children, ...props }, ref) => createElement('a', { ref, ...props }, children)),
		useForm: initialData => {
			const [data, setFormData] = useState(initialData);

			return {
				data,
				setData: (key, value) => setFormData(previousData => ({ ...previousData, [key]: value })),
				post: vi.fn(),
				put: vi.fn(),
				processing: false,
				errors: {},
			};
		},
	};
});

vi.mock('axios', () => ({
	default: { post: axiosPostSpy.mockResolvedValue({ data: [] }) },
}));

vi.mock('../../components/inputs/SingerSelect', () => ({
	default: ({ ariaLabel, updateFn }) => (
		<button type="button" onClick={() => updateFn([42])}>
			Select {ariaLabel}
		</button>
	),
}));

vi.mock('../../hooks/useRoute', () => ({
	default: () => ({ route: name => `/${name}` }),
}));

test('shows folder details, viewers, and editors tabs', () => {
	render(
		<FolderForm
			folder={null}
			ensembles={[]}
			roles={[]}
			voiceParts={[]}
			singerStatuses={[{ id: 'members', name: 'Members', slug: 'members' }]}
		/>
	);

	expect(screen.getByRole('tab', { name: 'Details' })).toBeTruthy();
	expect(screen.getByRole('tab', { name: 'Viewers' })).toBeTruthy();
	expect(screen.getByRole('tab', { name: 'Editors' })).toBeTruthy();
	expect(screen.getAllByText('Members')).toHaveLength(2);
});

test('previews the selected folder viewers', async () => {
	render(<FolderForm folder={null} ensembles={[]} roles={[]} voiceParts={[]} singerStatuses={[]} />);

	fireEvent.click(screen.getByRole('tab', { name: 'Viewers' }));
	fireEvent.click(screen.getByRole('button', { name: 'Select Singers who can view' }));

	await waitFor(() => {
		expect(axiosPostSpy).toHaveBeenLastCalledWith('/member-targeting.preview', {
			audience_type: 'folder_viewers',
			singer_ids: [42],
			role_ids: [],
			voice_part_ids: [],
			singer_statuses: [],
			ensemble_ids: [],
		});
	});
});
