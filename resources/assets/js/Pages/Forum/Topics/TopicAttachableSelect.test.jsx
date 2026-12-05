import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import axios from 'axios';
import TopicAttachableSelect from './TopicAttachableSelect';

vi.mock('axios', () => ({ default: { get: vi.fn() } }));
vi.mock('../../../hooks/useRoute', () => ({
	default: () => ({ route: (name, params) => `/${name}/${params?.keyword ?? ''}` }),
}));

test('searches and selects one song or event with a matching icon', async () => {
	const song = { id: 1, type: 'song', title: 'Winter Song', status: 'Active', categories: ['Seasonal'] };
	const event = {
		id: 2,
		type: 'event',
		title: 'Winter Concert',
		start_date: '2026-10-28T19:30:00.000Z',
		event_type: 'Rehearsal',
	};
	const updateFn = vi.fn();
	axios.get.mockResolvedValue({ data: [event, song] });

	render(<TopicAttachableSelect updateFn={updateFn} />);

	const input = screen.getByRole('combobox', { name: 'Attach Song/Event' });
	fireEvent.change(input, { target: { value: 'Winter' } });

	const songOption = await screen.findByRole('option', { name: /Winter Song/ });
	const eventOption = screen.getByRole('option', { name: /Winter Concert/ });

	expect(within(songOption).getByRole('img', { name: 'Song' })).toBeInTheDocument();
	expect(within(songOption).getByText('Active').previousElementSibling).not.toHaveClass('!text-white');
	const eventIcon = within(eventOption).getByRole('img', { name: 'Event' });
	expect(eventIcon.querySelector('i')).toHaveClass('text-gray-400');
	expect(within(songOption).getByText('Active').previousElementSibling).toHaveClass('fa-circle', 'text-emerald-500');
	expect(within(songOption).getByText('Seasonal')).toHaveClass('bg-gray-200');
	const eventDate = within(eventOption).getByText(/Oct 2026/);
	expect(eventDate.parentElement.querySelector('i')).toHaveClass('fa-calendar-day');
	expect(eventDate.parentElement.querySelector('i')).not.toHaveClass('!text-white');
	expect(within(eventOption).getByText('Rehearsal')).toHaveClass('bg-gray-200');

	fireEvent.click(songOption);
	await waitFor(() => expect(updateFn).toHaveBeenLastCalledWith(song));
	expect(screen.getByText('Winter Song')).toBeInTheDocument();
	const selectedSongIcon = screen.getByRole('img', { name: 'Song' });
	expect(selectedSongIcon.querySelector('i')).not.toHaveClass('!text-white');
	expect(screen.getByText('Active')).not.toHaveClass('!text-white');

	fireEvent.change(input, { target: { value: 'Winter' } });
	const selectedSongOption = await screen.findByRole('option', { name: /Winter Song/ });
	expect(within(selectedSongOption).getByRole('img', { name: 'Song' }).querySelector('i')).toHaveClass(
		'!text-white'
	);
	expect(within(selectedSongOption).getByText('Active')).toHaveClass('!text-white');

	fireEvent.change(input, { target: { value: 'Concert' } });
	fireEvent.click(await screen.findByRole('option', { name: /Winter Concert/ }));
	await waitFor(() => expect(updateFn).toHaveBeenLastCalledWith(event));

	expect(Array.isArray(updateFn.mock.lastCall[0])).toBe(false);
	const selectedEventIcon = screen.getByRole('img', { name: 'Event' });
	expect(selectedEventIcon.querySelector('i')).not.toHaveClass('!text-white');
	const selectedEventDate = screen.getByText(/Oct 2026/);
	expect(selectedEventDate.parentElement.querySelector('i')).not.toHaveClass('!text-white');

	fireEvent.change(input, { target: { value: 'Concert' } });
	const selectedEventOption = await screen.findByRole('option', { name: /Winter Concert/ });
	expect(within(selectedEventOption).getByRole('img', { name: 'Event' }).querySelector('i')).toHaveClass(
		'!text-white'
	);
	expect(within(selectedEventOption).getByText(/Oct 2026/).parentElement.querySelector('i')).toHaveClass(
		'!text-white'
	);
});
