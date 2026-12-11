import React from 'react';
import FilterCustomDrawerField from './FilterCustomDrawerField';
import FilterDateRangeField from './FilterDateRangeField';
import FilterDrawerChoiceField from './FilterDrawerChoiceField';
import FilterSearchField from './FilterSearchField';
import FilterTextField from './FilterTextField';
import FilterToolbarChoiceField from './FilterToolbarChoiceField';
import { getFilterOptions, isMultipleFilter } from './utils';

export { renderFilterOption } from './FilterOption';

const FilterFieldRenderer = ({
	filter,
	value,
	onChange,
	variant = 'drawer',
	layout = 'field',
	filterLabel,
	className = '',
	optionClassName = '',
	options: optionsOverride,
	optionsContext,
	inline = false,
	optionCompact = false,
	onClose,
	onDraftChange,
	hideActions = false,
	showEmptyOption = true,
	renderActions,
	onClear,
	onReset,
}) => {
	const options = optionsOverride ?? getFilterOptions(filter, optionsContext);
	const multiple = isMultipleFilter(filter);

	if (variant === 'toolbar' && filter.renderToolbarField) {
		return filter.renderToolbarField({ value, onChange, options, filter });
	}
	if (variant === 'toolbar' && layout === 'options' && filter.renderField) {
		return filter.renderField({ value, onChange, options, filter, surface: 'pill' });
	}

	if (variant === 'drawer' && filter.renderField) {
		return (
			<FilterCustomDrawerField
				filter={filter}
				value={value}
				onChange={onChange}
				options={options}
				multiple={multiple}
				onClear={onClear}
				onReset={onReset}
			/>
		);
	}

	if (layout === 'search') {
		return (
			<FilterSearchField
				filter={filter}
				value={value}
				onChange={onChange}
				filterLabel={filterLabel}
				className={className}
			/>
		);
	}

	if (filter.type === 'daterange') {
		return (
			<FilterDateRangeField
				filter={filter}
				value={value}
				onChange={onChange}
				variant={variant}
				inline={inline}
				onClose={onClose}
				onDraftChange={onDraftChange}
				hideActions={hideActions}
				renderActions={renderActions}
			/>
		);
	}

	if (filter.type === 'text' || filter.type === 'date') {
		return (
			<FilterTextField
				filter={filter}
				value={value}
				onChange={onChange}
				variant={variant}
				layout={layout}
				onClear={onClear}
				onReset={onReset}
			/>
		);
	}

	if (variant === 'drawer') {
		return (
			<FilterDrawerChoiceField
				filter={filter}
				value={value}
				onChange={onChange}
				options={options}
				multiple={multiple}
				showEmptyOption={showEmptyOption}
				onClear={onClear}
				onReset={onReset}
			/>
		);
	}

	return (
		<FilterToolbarChoiceField
			filter={filter}
			value={value}
			onChange={onChange}
			options={options}
			className={className}
			optionClassName={optionClassName}
			optionCompact={optionCompact}
			showEmptyOption={showEmptyOption}
		/>
	);
};

export default FilterFieldRenderer;
