import React from 'react';
import CheckboxInput from "./CheckboxInput";
import Label from "./Label";
import classNames from "../../classNames";
 
const CheckboxWithLabel = ({
    id,
    name,
    label,
    value,
    checked,
    onChange,
    className = '',
    isChanged = false,
    disabled = false,
    tooltip,
}) => (
    <div
        title={tooltip}
        className={classNames(
            'relative flex items-start sm:col-span-6 gap-3',
            disabled && 'cursor-not-allowed opacity-50',
            className
        )}
    >
        <div className="flex items-center h-5">
            <CheckboxInput
                id={id}
                name={name}
                value={value}
                checked={checked}
                onChange={onChange}
                disabled={disabled}
            />
        </div>
        <div className="text-sm">
			<Label label={label} forInput={id} className={isChanged ? 'font-medium text-purple-700' : ''} />
        </div>
    </div>
);

export default CheckboxWithLabel;