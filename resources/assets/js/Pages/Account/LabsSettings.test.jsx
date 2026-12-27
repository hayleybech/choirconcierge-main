import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { router } from '@inertiajs/react';
import { vi } from 'vitest';
import LabsSettings from './LabsSettings';

vi.mock('@inertiajs/react', () => ({ router: { put: vi.fn() } }));
vi.mock('../../hooks/useRoute', () => ({ default: () => ({ route: name => name }) }));

it('updates the signed-in user’s pitch charge preference', () => {
	render(
		<LabsSettings
			accountRoute="central.account"
			labs={[
				{
					key: 'pitch-charge',
					name: 'Pitch pipe charge',
					description: 'Hold a pitch button for one second to charge; the note plays once the charge is full.',
					enabled: false,
				},
			]}
		/>,
	);

	fireEvent.click(screen.getByRole('switch', { name: 'Pitch pipe charge' }));

	expect(router.put).toHaveBeenCalledWith(
		'central.account.labs.pitch-charge.update',
		{ enabled: true },
		expect.objectContaining({ preserveScroll: true }),
	);
});

it('turns on the super-admin inbox preview override from labs', () => {
	render(
		<LabsSettings
			accountRoute="central.account"
			labs={[
				{
					key: 'inbox-preview',
					name: 'Inbox Preview',
					description: 'When on, force Inbox Preview on for your account across all tenants. When off, each tenant’s setting applies.',
					enabled: false,
				},
			]}
		/>,
	);

	fireEvent.click(screen.getByRole('switch', { name: 'Inbox Preview' }));

	expect(router.put).toHaveBeenCalledWith(
		'central.account.labs.inbox-preview.update',
		{ enabled: true },
		expect.objectContaining({ preserveScroll: true }),
	);
});