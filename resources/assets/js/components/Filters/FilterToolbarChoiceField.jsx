import React from 'react';
import Tooltip from '../Tooltip';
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
					<Tooltip key={String(option.id)} content={option.tooltip} className="w-full" asChild>
						<label
							tabIndex={option.disabled && option.tooltip ? 0 : undefined}
							className={`flex w-full items-center gap-2 rounded ${
								optionCompact ? 'text-xs' : 'text-sm'
							} text-gray-700 ${
								option.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
							} ${optionClassName || 'px-2 py-1.5 hover:bg-gray-50'}`}
						>
							<input
								type={multiple ? 'checkbox' : 'radio'}
								name={`filter-${filter.name}`}
								checked={checked}
								onChange={() => onChange(getNextChoiceValue(multiple, selectedValues, option, checked))}
								disabled={option.disabled}
								onClick={event => {
									if (!multiple && checked) {
										event.preventDefault();
										onChange(getNextChoiceValue(multiple, selectedValues, option, checked));
									}
								}}
								className={`border-gray-300 text-purple-600 focus:ring-purple-500 ${
									multiple ? 'rounded' : 'rounded-full'
								}`}
							/>
							{renderFilterOption(filter, option, optionCompact)}
						</label>
					</Tooltip>
				);
			})}
		</div>
	);
};

export default FilterToolbarChoiceField;
