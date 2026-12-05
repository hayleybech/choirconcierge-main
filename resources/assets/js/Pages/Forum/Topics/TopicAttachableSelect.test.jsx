import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import axios from 'axios';
import TopicAttachableSelect from './TopicAttachableSelect';

vi.mock('axios', () => ({ default: { get: vi.fn() } }));
vi.mock('../../../components/Icon', () => ({
	default: ({ icon }) => <i data-testid={`${icon}-icon`} />,
}));
vi.mock('../../../hooks/useRoute', () => ({
	default: () => ({ route: (name, params) => `/${name}/${params?.keyword ?? ''}` }),
}));

test('searches and selects one song or event with a matching icon', async () => {
	const song = { id: 1, type: 'song', title: 'Winter Song' };
	const event = { id: 2, type: 'event', title: 'Winter Concert' };
	const updateFn = vi.fn();
	axios.get.mockResolvedValue({ data: [event, song] });

	render(<TopicAttachableSelect updateFn={updateFn} />);

	const input = screen.getByRole('combobox', { name: 'Attach Song/Event' });
	fireEvent.change(input, { target: { value: 'Winter' } });

	const songOption = await screen.findByRole('option', { name: 'Winter Song' });
	const eventOption = screen.getByRole('option', { name: 'Winter Concert' });

	expect(within(songOption).getByTestId('music-icon')).toBeInTheDocument();
	expect(within(eventOption).getByTestId('calendar-icon')).toBeInTheDocument();

	fireEvent.click(songOption);
	await waitFor(() => expect(updateFn).toHaveBeenLastCalledWith(song));
	expect(screen.getByText('Winter Song')).toBeInTheDocument();
	expect(screen.getByTestId('music-icon')).toBeInTheDocument();

	fireEvent.change(input, { target: { value: 'Concert' } });
	fireEvent.click(await screen.findByRole('option', { name: 'Winter Concert' }));
	await waitFor(() => expect(updateFn).toHaveBeenLastCalledWith(event));

	expect(Array.isArray(updateFn.mock.lastCall[0])).toBe(false);
	expect(screen.getByTestId('calendar-icon')).toBeInTheDocument();
});
