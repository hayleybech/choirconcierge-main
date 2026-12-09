import React from 'react';
import FilterActions from './FilterActions';
import Label from '../inputs/Label';
import TextInput from '../inputs/TextInput';
import { formatDateInputValue, getClearedFilterValue, getDefaultFilterValue, isFilterValueNonDefault } from './utils';

const FilterTextField = ({ filter, value, onChange, variant, layout, onClear, onReset }) => {
	const defaultValue = getDefaultFilterValue(filter);
	const nonDefault = isFilterValueNonDefault(filter, value);
	const showDrawerActions = variant === 'drawer' && (filter.showActions || filter.showDefaultMarker);
	const isToolbarPopoverField = variant === 'toolbar' && layout === 'options';
	const input = (
		<div className={variant === 'drawer' || isToolbarPopoverField ? 'space-y-1' : 'space-y-1 px-3 pb-2'}>
			{!showDrawerActions && !isToolbarPopoverField && <Label label={filter.label} forInput={filter.name} />}
			<TextInput
				name={filter.name}
				type={filter.inputType ?? (filter.type === 'date' ? 'date' : 'text')}
				value={filter.type === 'date' ? formatDateInputValue(value) : value ?? ''}
				updateFn={onChange}
				size={variant === 'drawer' ? 'md' : 'sm'}
				placeholder={filter.placeholder}
				aria-label={filter.label}
				className={nonDefault ? 'border-purple-300 bg-purple-50' : ''}
			/>
		</div>
	);

	if (!showDrawerActions) {
		return input;
	}

	return (
		<fieldset className="space-y-2">
			<div className="flex items-center justify-between gap-2">
				<div className="flex min-w-0 items-center gap-2">
					<Label
						label={filter.label}
						forInput={filter.name}
						className={`text-sm font-medium ${
							nonDefault && filter.modifiedLabelClassName ? filter.modifiedLabelClassName : 'text-gray-700'
						}`}
					/>
					{filter.showDefaultMarker && nonDefault && (
						<span title="Filter differs from default" className="h-1.5 w-1.5 shrink-0 rounded-full bg-purple-700" />
					)}
				</div>
				{filter.showActions && (
					<FilterActions
						onClear={() => (onClear ? onClear() : onChange(getClearedFilterValue(filter)))}
						onReset={() => (onReset ? onReset() : onChange(defaultValue))}
						clearLabel={filter.clearLabel}
						resetDisabled={!nonDefault}
						resetAriaLabel={filter.resetAriaLabel ?? `Reset ${filter.label} filter`}
					/>
				)}
			</div>
			{input}
		</fieldset>
	);
};

export default FilterTextField;