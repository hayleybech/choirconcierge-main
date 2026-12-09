import React from 'react';
import FilterActions from './FilterActions';
import { getSelectedCount } from './FilterOption';
import { getClearedFilterValue, getDefaultFilterValue, isFilterValueNonDefault } from './utils';

const FilterCustomDrawerField = ({ filter, value, onChange, options, multiple, onClear, onReset }) => {
	const defaultValue = getDefaultFilterValue(filter);
	const nonDefault = isFilterValueNonDefault(filter, value);

	return (
		<fieldset className="min-w-0 space-y-2">
			<div className="flex items-center justify-between gap-2">
				<div className="flex min-w-0 items-center gap-2">
					<legend
						className={`text-sm font-medium ${
							nonDefault && filter.modifiedLabelClassName
								? filter.modifiedLabelClassName
								: 'text-gray-700'
						}`}
					>
						{filter.label}
					</legend>
					{multiple && (
						<span className="shrink-0 text-xs text-gray-500">{getSelectedCount(value)} selected</span>
					)}
					{filter.showDefaultMarker && nonDefault && (
						<span
							title="Filter differs from default"
							className="h-1.5 w-1.5 shrink-0 rounded-full bg-purple-700"
						/>
					)}
				</div>
				{filter.showActions && (
					<FilterActions
						onSelectAll={
							multiple && options.length > 0
								? () => onChange(options.filter(option => !option.disabled).map(option => option.id))
								: null
						}
						onClear={() => (onClear ? onClear() : onChange(getClearedFilterValue(filter)))}
						onReset={() => (onReset ? onReset() : onChange(defaultValue))}
						selectAllLabel={filter.selectAllLabel ?? 'Select All'}
						clearLabel={filter.clearLabel}
						resetDisabled={!nonDefault}
						resetAriaLabel={filter.resetAriaLabel ?? `Reset ${filter.label} filter`}
					/>
				)}
			</div>
			{filter.renderField({ value, onChange, options, filter, surface: 'drawer' })}
		</fieldset>
	);
};

export default FilterCustomDrawerField;
