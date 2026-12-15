import React from 'react';
import Icon from '../../../components/Icon';
import CheckboxGroup from '../../../components/inputs/CheckboxGroup';
import {
	createSingerChoiceFilter,
	createSingerEnsembleFilters,
	createSingerStatusFilter,
	createSingerVoicePartFilter,
} from '../../../components/SingerFilterDescriptors';

export function createAttendanceFilterDescriptors({ voiceParts, ensembles, eventEnsembles = [], singerStatuses }) {
	const eventEnsembleIds = eventEnsembles.map(ensemble => String(ensemble.id));
	const ensembleOptions = ensembles.map(ensemble => {
		const wasInvited = eventEnsembleIds.includes(String(ensemble.id));

		return {
			id: ensemble.id,
			name: ensemble.name,
			...(!wasInvited && {
				disabled: true,
				tooltip: "This ensemble wasn't invited to the event.",
			}),
		};
	});
	const singerStatusFilter = createSingerStatusFilter({
		statuses: singerStatuses,
		name: 'status.id',
		label: 'Singer Status',
		defaultValue: [],
		drawerOrder: 1,
		clearLabel: 'None',
		description:
			'By default, the roster shows singers who were active at the event. Selecting a status instead matches singers by their current status, including singers who were not active then.',
		renderField: ({ value, onChange, options, filter, surface }) => (
			<div
				className={
					surface === 'drawer'
						? 'space-y-2'
						: surface === 'add-filter'
						? 'min-h-0 flex-1 overflow-y-auto px-3'
						: 'min-h-0 flex-1 overflow-y-auto'
				}
			>
				<p className="text-xs text-gray-500">{filter.description}</p>
				<CheckboxGroup
					name={filter.name}
					options={options}
					value={Array.isArray(value) ? value : []}
					updateFn={onChange}
					vertical={surface !== 'drawer'}
					renderOption={option =>
						filter.renderOption(
							option,
							surface === 'drawer' ? filter.drawerOptionCompact : filter.addFilterOptionCompact
						)
					}
				/>
			</div>
		),
	});

	return [
		{
			name: 'user.name',
			label: 'Name',
			type: 'text',
			defaultValue: '',
			showActions: true,
			showDefaultMarker: true,
		},
		createSingerVoicePartFilter(voiceParts, { drawerOrder: 2, clearLabel: 'None' }),
		...createSingerEnsembleFilters(ensembles, {
			name: 'enrolments.ensemble_id',
			defaultValue: eventEnsembles.map(ensemble => ensemble.id),
			options: ensembleOptions,
			drawerOrder: 4,
			clearLabel: 'None',
		}),
		createSingerChoiceFilter({
			name: 'attendance.response',
			label: 'Attendance Response',
			defaultValue: [],
			drawerOrder: 3,
			addFilterOptionCompact: true,
			options: [
				{ id: 'present', name: 'On Time', icon: 'check', colour: 'text-emerald-500' },
				{ id: 'late', name: 'Late', icon: 'alarm-snooze', colour: 'text-yellow-500' },
				{ id: 'unknown', name: 'Not recorded', icon: 'circle', colour: 'text-gray-500' },
				{
					id: 'late_deemed_absent',
					name: 'Late (Deemed Absent)',
					icon: 'alarm-exclamation',
					colour: 'text-orange-500',
				},
				{ id: 'absent', name: 'Absent', icon: 'times', colour: 'text-red-500' },
			],
			renderOption: (option, compact) => (
				<span
					className={`inline-flex items-center gap-1.5 font-medium text-gray-500 ${compact ? 'text-xs' : ''}`}
				>
					<Icon icon={option.icon} className={option.colour} />
					{option.name}
				</span>
			),
		}),
		singerStatusFilter,
	];
}
