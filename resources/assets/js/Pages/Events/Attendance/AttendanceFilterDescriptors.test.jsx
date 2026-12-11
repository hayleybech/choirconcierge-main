import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { vi } from 'vitest';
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

it('defaults to invited ensembles and disables other ensemble choices', () => {
	const ensembleFilter = createAttendanceFilterDescriptors({
		voiceParts: [],
		ensembles: [
			{ id: 12, name: 'The Test Tones' },
			{ id: 34, name: 'Youth Chorus' },
		],
		eventEnsembles: [{ id: 12, name: 'The Test Tones' }],
		singerStatuses: [],
	}).find(filter => filter.name === 'enrolments.ensemble_id');
	const onChange = vi.fn();

	expect(ensembleFilter.defaultValue).toEqual([12]);

	render(<FilterFieldRenderer filter={ensembleFilter} value={[12]} onChange={onChange} variant="drawer" />);

	expect(screen.getByLabelText('The Test Tones')).toBeChecked();
	const disabledEnsemble = screen.getByLabelText('Youth Chorus');
	expect(disabledEnsemble).toBeDisabled();
	expect(screen.queryByTitle("This ensemble wasn't invited to the event.")).not.toBeInTheDocument();
	const tooltipTrigger = disabledEnsemble.parentElement.parentElement;
	expect(tooltipTrigger).toHaveAttribute('tabindex', '0');

	fireEvent.focus(tooltipTrigger);

	const tooltip = screen.getByRole('tooltip');
	expect(tooltip).toHaveTextContent("This ensemble wasn't invited to the event.");
	expect(tooltipTrigger).toHaveAttribute('aria-describedby', tooltip.id);

	fireEvent.blur(tooltipTrigger);
	fireEvent.mouseEnter(tooltipTrigger.parentElement);

	expect(screen.getByRole('tooltip')).toHaveTextContent("This ensemble wasn't invited to the event.");

	fireEvent.click(screen.getByRole('button', { name: 'Select All' }));

	expect(onChange).toHaveBeenCalledWith([12]);
});