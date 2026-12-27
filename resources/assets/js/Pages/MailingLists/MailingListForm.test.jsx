import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import MailingListForm from './MailingListForm';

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
				setData: (key, value) =>
					typeof key === 'string'
						? setFormData(previousData => ({ ...previousData, [key]: value }))
						: setFormData(key),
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

test('shows details, recipients, and senders tabs', () => {
	render(
		<MailingListForm
			list={{ list_type: 'distribution' }}
			roles={[]}
			voiceParts={[]}
			singerStatuses={[{ id: 'members', name: 'Members', slug: 'members' }]}
			ensembles={[]}
		/>
	);

	expect(screen.getByRole('tab', { name: 'Details' })).toBeTruthy();
	expect(screen.getByRole('tab', { name: 'Recipients' })).toBeTruthy();
	expect(screen.getByRole('tab', { name: 'Senders' })).toBeTruthy();

	fireEvent.click(screen.getByRole('tab', { name: 'Recipients' }));
	expect(screen.getByText('Members')).toBeTruthy();

	fireEvent.click(screen.getByRole('tab', { name: 'Senders' }));
	expect(screen.getByText('Members')).toBeTruthy();
});

test('previews the selected mailing-list recipients', async () => {
	render(
		<MailingListForm
			list={{ list_type: 'distribution' }}
			roles={[]}
			voiceParts={[]}
			singerStatuses={[]}
			ensembles={[]}
		/>
	);

	fireEvent.click(screen.getByRole('tab', { name: 'Recipients' }));
	fireEvent.click(screen.getByRole('button', { name: 'Select Singers who receive emails' }));

	await waitFor(() => {
		expect(axiosPostSpy).toHaveBeenLastCalledWith('/member-targeting.preview', {
			audience_type: 'mailing_list_recipients',
			singer_ids: [42],
			role_ids: [],
			voice_part_ids: [],
			singer_statuses: [],
			ensemble_ids: [],
		});
	});
});
