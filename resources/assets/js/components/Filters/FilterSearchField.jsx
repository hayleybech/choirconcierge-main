import React from 'react';
import Icon from '../Icon';
import { formatDateInputValue } from './utils';

const FilterSearchField = ({ filter, value, onChange, filterLabel, className = '' }) => {
	const isDateInput = filter.type === 'date';
	const inputLabel = isDateInput
		? `${filter.label}${filterLabel ? ` for ${filterLabel}` : ''}`
		: `Search ${filterLabel ? `${filterLabel} by ${filter.label.toLowerCase()}` : filter.label}`;
	const clearLabel = isDateInput ? `Clear ${inputLabel}` : `Clear ${filterLabel || filter.label} search`;

	return (
		<label className={`relative block ${className || 'w-40 shrink-0 grow md:grow-0'}`}>
			<span className="sr-only">{inputLabel}</span>
			<span
				aria-hidden="true"
				className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-gray-400"
			>
				<Icon icon={isDateInput ? 'calendar-day' : 'search'} size="text-xs" type="regular" />
			</span>
			<input
				type={isDateInput ? 'date' : 'text'}
				role={isDateInput ? 'textbox' : 'searchbox'}
				aria-label={inputLabel}
				placeholder={isDateInput ? '' : 'Search'}
				value={isDateInput ? formatDateInputValue(value) : value ?? ''}
				onChange={event => onChange(event.target.value)}
				className="block h-6 lg:h-8 w-full rounded-full border-gray-300 py-0 pl-8 pr-8 text-xs shadow-none focus:border-purple-500 focus:ring-purple-500"
			/>
			{value && (
				<button
					type="button"
					aria-label={clearLabel}
					onClick={() => onChange('')}
					className="absolute inset-y-0 right-1 flex w-6 items-center justify-center rounded-full text-gray-400 hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-500"
				>
					<Icon icon="times" size="text-xs" type="regular" />
				</button>
			)}
		</label>
	);
};

export default FilterSearchField;
