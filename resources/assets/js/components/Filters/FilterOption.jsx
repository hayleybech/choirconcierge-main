import React from 'react';
import Badge from '../Badge';
import { isMultipleFilter } from './utils';

export function renderFilterOption(filter, option, compact = false, isChanged = false) {
	if (option.id === '') {
		return getOptionLabel(option);
	}

	if (filter.renderOption) {
		return filter.renderOption(option, compact, isChanged);
	}

	return (
		<Badge colour="bg-gray-100 text-gray-800" compact={compact}>
			{getOptionLabel(option)}
		</Badge>
	);
}

export function getChoiceOptions(filter, options, showEmptyOption) {
	return !showEmptyOption || isMultipleFilter(filter) || filter.allowEmpty === false
		? options
		: [{ id: '', name: filter.emptyOptionLabel ?? 'Any' }, ...options];
}

export function getNextChoiceValue(multiple, selectedValues, option, checked) {
	if (!multiple) {
		return checked ? '' : option.id;
	}

	const nonEmptyValues = selectedValues.filter(selectedValue => selectedValue !== '');

	return checked
		? nonEmptyValues.filter(selectedValue => String(selectedValue) !== String(option.id))
		: [...nonEmptyValues, option.id];
}

export function renderDrawerFilterOption(filter, option) {
	return renderFilterOption(filter, option, filter.drawerOptionCompact ?? false);
}

export function getSelectedCount(value) {
	return Array.isArray(value)
		? value.filter(selectedValue => selectedValue !== null && selectedValue !== undefined && selectedValue !== '')
				.length
		: 0;
}

function getOptionLabel(option) {
	return option.name ?? option.label ?? String(option.id);
}