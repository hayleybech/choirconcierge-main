import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import FilterFieldRenderer from '../../../components/Filters/FilterFieldRenderer';
import { createAttendanceFilterDescriptors } from './AttendanceFilterDescriptors';

it('explains the event-time roster default and current-status filter', () => {
	const statusFilter = createAttendanceFilterDescriptors({
		voiceParts: [],
		ensembles: [],
		singerStatuses: [
			{ id: 'members', name: 'Members' },
			{ id: 'archived-members', name: 'Archived Members' },
		],
	}).find(filter => filter.name === 'status.id');

	render(<FilterFieldRenderer filter={statusFilter} value={[]} onChange={() => {}} variant="drawer" />);

	expect(
		screen.getByText(
			'By default, the roster shows singers who were active at the event. Selecting a status instead matches singers by their current status, including singers who were not active then.'
		)
	).toBeInTheDocument();
});