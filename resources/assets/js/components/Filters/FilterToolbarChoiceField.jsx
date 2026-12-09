import React from 'react';
import { getChoiceOptions, getNextChoiceValue, renderFilterOption } from './FilterOption';
import { isMultipleFilter } from './utils';

const FilterToolbarChoiceField = ({
	filter,
	value,
	onChange,
	options,
	className,
	optionClassName,
	optionCompact,
	showEmptyOption,
}) => {
	const multiple = isMultipleFilter(filter);
	const selectedValues = multiple ? (Array.isArray(value) ? value : []) : [value ?? ''];
	const choiceOptions = getChoiceOptions(filter, options, showEmptyOption);

	return (
		<div data-filter-field-options className={`${className || 'max-h-60'} space-y-1 overflow-y-auto`}>
			{choiceOptions.map(option => {
				const checked = selectedValues.some(selectedValue => String(selectedValue) === String(option.id));

				return (
					<label
						key={String(option.id)}
						className={`flex cursor-pointer items-center gap-2 rounded ${
							optionCompact ? 'text-xs' : 'text-sm'
						} text-gray-700 ${optionClassName || 'px-2 py-1.5 hover:bg-gray-50'}`}
					>
						<input
							type={multiple ? 'checkbox' : 'radio'}
							name={`filter-${filter.name}`}
							checked={checked}
							onChange={() => onChange(getNextChoiceValue(multiple, selectedValues, option, checked))}
							onClick={event => {
								if (!multiple && checked) {
									event.preventDefault();
									onChange(getNextChoiceValue(multiple, selectedValues, option, checked));
								}
							}}
							className={`border-gray-300 text-purple-600 focus:ring-purple-500 ${multiple ? 'rounded' : 'rounded-full'}`}
						/>
						{renderFilterOption(filter, option, optionCompact)}
					</label>
				);
			})}
		</div>
	);
};

export default FilterToolbarChoiceField;