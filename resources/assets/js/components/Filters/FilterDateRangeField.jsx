import React from 'react';
import DateRangeCalendarInput from '../inputs/DateRangeCalendarInput';

const FilterDateRangeField = ({
	filter,
	value,
	onChange,
	variant,
	inline,
	onClose,
	onDraftChange,
	hideActions,
	renderActions,
}) => (
	<fieldset className={filter.fieldClassName ?? 'space-y-2'}>
		{variant === 'drawer' && <legend className="text-sm font-medium text-gray-700">{filter.label}</legend>}
		<DateRangeCalendarInput
			ariaLabel={filter.ariaLabel ?? `${filter.label} date range`}
			startDate={value?.from}
			endDate={value?.to}
			startMonth={filter.startMonth}
			endMonth={filter.endMonth}
			updateFn={onChange}
			inline={inline}
			onClose={onClose}
			onDraftChange={onDraftChange}
			hideActions={hideActions}
			renderActions={renderActions}
		>
			{filter.children}
		</DateRangeCalendarInput>
	</fieldset>
);

export default FilterDateRangeField;