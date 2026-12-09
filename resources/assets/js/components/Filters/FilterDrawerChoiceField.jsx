import React from 'react';
import CheckboxGroup from '../inputs/CheckboxGroup';
import FilterActions from './FilterActions';
import { getChoiceOptions, getSelectedCount, renderDrawerFilterOption, renderFilterOption } from './FilterOption';
import { getClearedFilterValue, getDefaultFilterValue, isFilterValueNonDefault } from './utils';

const FilterDrawerChoiceField = ({ filter, value, onChange, options, multiple, showEmptyOption, onClear, onReset }) => {
	const defaultValue = getDefaultFilterValue(filter);
	const nonDefault = isFilterValueNonDefault(filter, value);
	const choiceOptions = getChoiceOptions(filter, options, showEmptyOption);

	return (
		<fieldset className="space-y-2">
			<div className="flex items-center justify-between gap-2">
				<div className="flex min-w-0 items-center gap-2">
					<legend
						className={`text-sm font-medium ${
							nonDefault && filter.modifiedLabelClassName ? filter.modifiedLabelClassName : 'text-gray-700'
						}`}
					>
						{filter.label}
					</legend>
					{multiple && <span className="shrink-0 text-xs text-gray-500">{getSelectedCount(value)} selected</span>}
					{filter.showDefaultMarker && nonDefault && (
						<span title="Filter differs from default" className="h-1.5 w-1.5 shrink-0 rounded-full bg-purple-700" />
					)}
				</div>
				{filter.showActions && (
					<FilterActions
						onSelectAll={multiple && options.length > 0 ? () => onChange(options.map(option => option.id)) : null}
						onClear={() => (onClear ? onClear() : onChange(getClearedFilterValue(filter)))}
						onReset={() => (onReset ? onReset() : onChange(defaultValue))}
						selectAllLabel={filter.selectAllLabel ?? 'Select All'}
						clearLabel={filter.clearLabel}
						resetDisabled={!nonDefault}
						resetAriaLabel={filter.resetAriaLabel ?? `Reset ${filter.label} filter`}
					/>
				)}
			</div>
			{multiple ? (
				<CheckboxGroup
					name={filter.name}
					options={options}
					value={Array.isArray(value) ? value : []}
					defaultValue={Array.isArray(defaultValue) ? defaultValue : []}
					updateFn={onChange}
					renderOption={option => renderDrawerFilterOption(filter, option)}
				/>
			) : (
				<div className="space-y-2">
					{choiceOptions.map(option => (
						<label key={String(option.id)} className="flex cursor-pointer items-center gap-3 text-sm text-gray-700">
							<input
								type="radio"
								name={`filter-${filter.name}`}
								checked={String(value ?? '') === String(option.id)}
								onChange={() => onChange(option.id)}
								className="border-gray-300 text-purple-600 focus:ring-purple-500"
							/>
							{renderFilterOption(filter, option)}
						</label>
					))}
				</div>
			)}
		</fieldset>
	);
};

export default FilterDrawerChoiceField;