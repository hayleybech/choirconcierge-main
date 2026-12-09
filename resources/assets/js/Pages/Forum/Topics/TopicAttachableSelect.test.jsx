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
	expect(within(eventOption).getByRole('img', { name: 'Event' })).toBeInTheDocument();
	expect(within(songOption).getByText('Active')).toBeInTheDocument();
	expect(within(songOption).getByText('Seasonal')).toBeInTheDocument();
	const eventDate = within(eventOption).getByText(/Oct.*2026/i);
	expect(eventDate).toBeInTheDocument();
	expect(within(eventOption).getByText('Rehearsal')).toBeInTheDocument();

	fireEvent.click(songOption);
	await waitFor(() => expect(updateFn).toHaveBeenLastCalledWith(song));
	expect(screen.getByText('Winter Song')).toBeInTheDocument();
	expect(screen.getByRole('img', { name: 'Song' })).toBeInTheDocument();
	expect(screen.getByText('Active')).toBeInTheDocument();

	fireEvent.change(input, { target: { value: 'Winter' } });
	const selectedSongOption = await screen.findByRole('option', { name: /Winter Song/ });
	expect(within(selectedSongOption).getByRole('img', { name: 'Song' })).toBeInTheDocument();
	expect(within(selectedSongOption).getByText('Active')).toBeInTheDocument();

	fireEvent.change(input, { target: { value: 'Concert' } });
	fireEvent.click(await screen.findByRole('option', { name: /Winter Concert/ }));
	await waitFor(() => expect(updateFn).toHaveBeenLastCalledWith(event));

	expect(Array.isArray(updateFn.mock.lastCall[0])).toBe(false);
	expect(screen.getByRole('img', { name: 'Event' })).toBeInTheDocument();
	expect(screen.getByText(/Oct.*2026/i)).toBeInTheDocument();

	fireEvent.change(input, { target: { value: 'Concert' } });
	const selectedEventOption = await screen.findByRole('option', { name: /Winter Concert/ });
	expect(within(selectedEventOption).getByRole('img', { name: 'Event' })).toBeInTheDocument();
	expect(within(selectedEventOption).getByText(/Oct.*2026/i)).toBeInTheDocument();
});
